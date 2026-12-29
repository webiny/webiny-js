import { WebinyError } from "@webiny/error";
import {
    type ISchedulerServiceCreateParams,
    type ISchedulerServiceUpdateParams,
    SchedulerService
} from "@webiny/api-scheduler/shared/abstractions.js";
import {
    CreateScheduleCommand,
    DeleteScheduleCommand,
    GetScheduleCommand,
    type SchedulerClient,
    UpdateScheduleCommand
} from "@webiny/aws-sdk/client-scheduler/index.js";
import { SCHEDULED_ACTION_EVENT_IDENTIFIER } from "@webiny/api-scheduler/constants.js";
import type { IScheduledActionEventPayload } from "~/createEventHandler.js";

export interface ISchedulerConfig {
    lambdaArn: string;
    roleArn: string;
}

/* EventBridge Scheduler invokes its target within a minute of the time it was given. */
const MIN_RETRY_SECONDS = 60;

export class EventBridgeSchedulerService implements SchedulerService.Interface {
    public constructor(
        private getClient: (config?: any) => Pick<SchedulerClient, "send">,
        private config: ISchedulerConfig
    ) {}

    public async create(params: SchedulerService.CreateParams): Promise<void> {
        const { id, scheduleFor, tenant, namespace } = params;

        if (scheduleFor <= new Date()) {
            throw new WebinyError(
                `Cannot create a schedule for "${id}" with date in the past`,
                "INVALID_SCHEDULE_DATE",
                {
                    scheduleFor,
                    tenant,
                    id
                }
            );
        }

        const exists = await this.exists({
            id,
            tenant,
            namespace
        });
        if (exists) {
            return this.sendUpdate(params);
        }

        return this.sendCreate(params);
    }

    public async update(params: SchedulerService.UpdateParams): Promise<void> {
        const { id, scheduleFor } = params;

        if (scheduleFor <= new Date()) {
            throw new WebinyError(
                `Cannot update an existing schedule for "${id}" with date in the past`,
                "INVALID_SCHEDULE_DATE",
                {
                    scheduleFor,
                    id
                }
            );
        }

        /*
         * The schedule can be gone while the scheduled action still exists, for example after a
         * failed or manual cleanup. UpdateScheduleCommand would then fail, so create it instead.
         */
        const exists = await this.exists(params);
        if (!exists) {
            return this.sendCreate(params);
        }

        return this.sendUpdate(params);
    }

    private async sendCreate(params: SchedulerService.CreateParams): Promise<void> {
        const client = this.getClient();

        const name = this.createScheduleName(params);
        const payload = this.createScheduledActionEventPayload(params);
        await client.send(this.createCommand(name, params.scheduleFor, payload));
    }

    private async sendUpdate(params: SchedulerService.UpdateParams): Promise<void> {
        const client = this.getClient();

        await client.send(
            new UpdateScheduleCommand({
                Name: this.createScheduleName(params),
                ScheduleExpression: this.createScheduleExpression(params.scheduleFor),
                FlexibleTimeWindow: {
                    Mode: "OFF"
                },
                Target: {
                    Arn: this.config.lambdaArn,
                    RoleArn: this.config.roleArn,
                    Input: this.createScheduledActionEventInput(params)
                },
                ActionAfterCompletion: "DELETE"
            })
        );
    }

    public async delete(params: SchedulerService.DeleteParams): Promise<void> {
        const client = this.getClient();

        const exists = await this.exists(params);
        if (!exists) {
            throw new WebinyError(
                `Cannot delete schedule "${params.id}", tenant "${params.tenant}", because it does not exist.`
            );
        }

        const name = this.createScheduleName(params);

        try {
            await client.send(new DeleteScheduleCommand({ Name: name }));
        } catch (ex) {
            if (ex.name === "ResourceNotFoundException") {
                return;
            }
            throw WebinyError.from(ex);
        }
    }

    public async exists(params: SchedulerService.ExistsParams): Promise<boolean> {
        const client = this.getClient();

        const name = this.createScheduleName(params);

        try {
            await client.send(new GetScheduleCommand({ Name: name }));
            return true;
        } catch (ex) {
            if (ex.name === "ResourceNotFoundException") {
                return false;
            }
            throw ex;
        }
    }

    public async retryLater(params: SchedulerService.RetryLaterParams): Promise<void> {
        const { id, tenant, namespace, scheduleFor, waitingSince, inSeconds } = params;
        const now = Date.now();
        const retryOn = new Date(now + Math.max(inSeconds, MIN_RETRY_SECONDS) * 1000);
        const payload: IScheduledActionEventPayload = {
            id,
            tenant,
            namespace,
            scheduleFor: scheduleFor.toISOString(),
            waitingSince: waitingSince.toISOString()
        };
        // The schedule that fired can still be there, so this one needs a name of its own.
        const name = `${this.createScheduleName(params)}-${now.toString(36)}`;
        await this.getClient().send(this.createCommand(name, retryOn, payload));
    }

    private createCommand(
        name: string,
        firesOn: Date,
        payload: IScheduledActionEventPayload
    ): CreateScheduleCommand {
        return new CreateScheduleCommand({
            Name: name,
            ScheduleExpression: this.createScheduleExpression(firesOn),
            FlexibleTimeWindow: {
                Mode: "OFF"
            },
            Target: {
                Arn: this.config.lambdaArn,
                RoleArn: this.config.roleArn,
                Input: JSON.stringify({ [SCHEDULED_ACTION_EVENT_IDENTIFIER]: payload })
            },
            ActionAfterCompletion: "DELETE"
        });
    }

    private createScheduleExpression(scheduleFor: Date): string {
        return `at(${scheduleFor.toISOString().replace(/\.\d{3}Z$/, "")})`;
    }

    private createScheduledActionEventInput(
        params: ISchedulerServiceCreateParams | ISchedulerServiceUpdateParams
    ): string {
        return JSON.stringify({
            [SCHEDULED_ACTION_EVENT_IDENTIFIER]: this.createScheduledActionEventPayload(params)
        });
    }

    private createScheduledActionEventPayload(
        params: SchedulerService.CreateParams | SchedulerService.UpdateParams
    ): IScheduledActionEventPayload {
        const { id, scheduleFor, tenant, namespace } = params;

        return {
            id,
            tenant,
            namespace,
            scheduleFor: scheduleFor.toISOString()
        };
    }

    private createScheduleName(params: SchedulerService.ExistsParams): string {
        // AWS EventBridge Scheduler names must match [0-9a-zA-Z-_.]+ and be <= 64 chars. `id`
        // (ScheduledActionId: "wby-schedule-<hash>") already satisfies both and is unique per
        // namespace + action type + target, so use it verbatim. Do NOT interpolate `namespace`
        // (contains "/", e.g. "Cms/Entry/<modelId>") or `tenant` — that produced names with illegal
        // characters that exceeded the length limit (ValidationException).
        return params.id;
    }
}
