import { createRegisterExtensionPlugin } from "@webiny/handler";
import type { IScheduledActionEventPayload } from "@webiny/api-kernel-core";
import { SchedulerService } from "@webiny/api-scheduler/shared/abstractions.js";

type Handler = (event: any, context?: any) => Promise<any>;

/* In place of EventBridge Scheduler: keeps what is scheduled, and fires it only when a test says so. */
export class LambdaSchedules {
    private readonly scheduled = new Map<string, IScheduledActionEventPayload>();

    /* Register it last: it replaces the API's own scheduler. */
    public createExtension() {
        const { scheduled } = this;
        const toPayload = (params: SchedulerService.CreateParams) => ({
            ...params,
            scheduleFor: params.scheduleFor.toISOString()
        });
        const service: SchedulerService.Interface = {
            create: async params => {
                scheduled.set(params.id, toPayload(params));
            },
            update: async params => {
                scheduled.set(params.id, toPayload(params));
            },
            delete: async ({ id }) => {
                scheduled.delete(id);
            },
            exists: async ({ id }) => scheduled.has(id),
            retryLater: async ({ inSeconds: _, waitingSince, ...params }) => {
                const payload = { ...toPayload(params), waitingSince: waitingSince.toISOString() };
                scheduled.set(params.id, payload);
            }
        };
        return createRegisterExtensionPlugin(({ container }) => {
            container.registerInstance(SchedulerService, service);
        });
    }

    public has(id: string): boolean {
        return this.scheduled.has(id);
    }

    /* Whether its time comes once more is up to whoever handles it. */
    public async fire(handler: Handler, id: string): Promise<IScheduledActionEventPayload> {
        const payload = this.scheduled.get(id);
        if (!payload) {
            throw new Error(`Nothing is scheduled as "${id}".`);
        }
        this.scheduled.delete(id);
        await this.send(handler, payload);
        return payload;
    }

    public async send(handler: Handler, payload: IScheduledActionEventPayload): Promise<void> {
        const context = { getRemainingTimeInMillis: () => 900_000, awsRequestId: "schedule" };
        await handler({ WebinyScheduledAction: payload }, context);
    }
}
