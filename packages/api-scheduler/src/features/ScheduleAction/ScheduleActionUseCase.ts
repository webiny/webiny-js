import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { parseIdentifier } from "@webiny/utils";
import { ScheduleActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetScheduledActionUseCase } from "~/features/GetScheduledAction/abstractions.js";
import type {
    Identity,
    IScheduledAction,
    IScheduledActionEntryValues,
    ScheduledActionType
} from "~/shared/abstractions.js";
import { ScheduledActionModelProvider, SchedulerService } from "~/shared/abstractions.js";
import {
    InvalidScheduleDateError,
    ScheduledActionPersistenceError,
    SchedulerServiceError
} from "~/domain/errors.js";
import { ScheduledActionId } from "~/domain/ScheduledActionId.js";
import { ScheduledActionIdWithVersion } from "~/domain/ScheduledActionIdWithVersion.js";
import { isValidDate } from "~/domain/isValidDate.js";
import type { GenericRecord } from "@webiny/api/types.js";
import { NamespaceHandlerExecutioner } from "~/features/NamespaceHandler/abstractions.js";

interface ICreateScheduleParams<T extends GenericRecord> {
    scheduleId: string;
    title: string;
    namespace: string;
    actionType: ScheduledActionType;
    targetId: string;
    scheduleFor: Date;
    identity: Identity;
    payload: T;
}
/**
 * Schedules an action for future execution
 *
 * Flow:
 * 1. Generate unique schedule ID from namespace+actionType+targetId
 * 2. Check if schedule already exists (for rescheduling logic)
 * 3. If exists: UPDATE schedule entry + scheduler timer
 * 4. If new: CREATE schedule entry + scheduler timer
 * 5. Rollback schedule entry if the scheduler fails
 */
class ScheduleActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private modelProvider: ScheduledActionModelProvider.Interface,
        private schedulerService: SchedulerService.Interface,
        private getScheduledAction: GetScheduledActionUseCase.Interface,
        private createEntryUseCase: CreateEntryUseCase.Interface,
        private updateEntryUseCase: UpdateEntryUseCase.Interface,
        private deleteEntryUseCase: DeleteEntryUseCase.Interface,
        private namespaceHandlerExecutioner: NamespaceHandlerExecutioner.Interface
    ) {}

    async execute<T extends GenericRecord>(
        params: UseCaseAbstraction.Params
    ): Promise<Result<IScheduledAction<T>, UseCaseAbstraction.Error>> {
        const identity = this.identityContext.getIdentity();

        let scheduleFor: Date;
        if (params.immediately) {
            // If the action should be executed immediately, we set the scheduleFor to the current date.
            // Calculate the soonest possible execution time.
            // Add at least 90 seconds of buffer to give the scheduler backend time to process the
            // schedule (e.g. AWS EventBridge has a minimum lead time).
            scheduleFor = new Date(Date.now() + 90000);
        } else if (isValidDate(params.scheduleFor)) {
            scheduleFor = params.scheduleFor;
        } else {
            return Result.fail(new InvalidScheduleDateError(params.scheduleFor));
        }

        // Generate unique schedule ID
        const actionId = ScheduledActionId.from({
            namespace: params.namespace,
            targetId: params.targetId,
            actionType: params.actionType
        });
        const scheduleId = ScheduledActionIdWithVersion.from(actionId);

        const existingResult = await this.getScheduledAction.execute({
            namespace: params.namespace,
            id: scheduleId
        });

        const namespaceHandlerResult = await this.namespaceHandlerExecutioner.execute<T>({
            scheduleId: actionId,
            immediately: params.immediately,
            scheduleFor,
            targetId: params.targetId,
            actionType: params.actionType,
            namespace: params.namespace
        });

        if (namespaceHandlerResult.isFail()) {
            return Result.fail(namespaceHandlerResult.error);
        }
        const payload = namespaceHandlerResult.value;

        if (existingResult.isFail()) {
            const error = existingResult.error;

            // NotFound means the action was not yet scheduled
            if (error.code === "Scheduler/ScheduledAction/NotFound") {
                return this.createSchedule<T>({
                    scheduleId,
                    title: payload.title,
                    namespace: params.namespace,
                    actionType: params.actionType,
                    targetId: params.targetId,
                    scheduleFor,
                    identity,
                    payload
                });
            }

            // Any other error (e.g. not authorized to read schedules) is returned as is.
            return Result.fail(error as UseCaseAbstraction.Error);
        }

        // Reschedule existing action
        const scheduledAction = existingResult.value;

        return this.reschedule<T>(scheduledAction, scheduleFor, identity, payload);
    }

    /**
     * Creates a new schedule
     */
    private async createSchedule<T extends GenericRecord>(
        params: ICreateScheduleParams<T>
    ): Promise<Result<IScheduledAction<T>, UseCaseAbstraction.Error>> {
        const {
            scheduleId: initialId,
            identity,
            payload,
            scheduleFor,
            actionType,
            targetId,
            title,
            namespace
        } = params;
        const { id: scheduleId } = parseIdentifier(initialId);
        const model = await this.modelProvider.get();

        const scheduledBy: Identity = {
            id: identity.id,
            type: identity.type,
            displayName: identity.displayName
        };

        // Create CMS entry
        const createResult = await this.createEntryUseCase.execute<IScheduledActionEntryValues<T>>(
            model,
            {
                id: scheduleId,
                values: {
                    scheduledFor: scheduleFor.toISOString(),
                    /**
                     * Headless CMS stamps a generated `_id` onto object values in place,
                     * so it gets a copy and `scheduledBy` stays a clean identity.
                     */
                    scheduledBy: { ...scheduledBy },
                    namespace,
                    title,
                    actionType,
                    targetId,
                    payload,
                    error: undefined
                }
            }
        );

        if (createResult.isFail()) {
            return Result.fail(
                new ScheduledActionPersistenceError(new Error(createResult.error.message))
            );
        }

        const scheduledAction: IScheduledAction<T> = {
            id: scheduleId,
            tenant: createResult.value.tenant,
            title,
            namespace,
            actionType,
            targetId,
            scheduledBy,
            scheduledFor: scheduleFor,
            savedOn: new Date(createResult.value.savedOn),
            payload,
            error: undefined
        };

        // Create the scheduler timer
        try {
            await this.schedulerService.create({
                id: scheduleId,
                tenant: createResult.value.tenant,
                namespace,
                scheduleFor: new Date(scheduleFor)
            });
        } catch (error) {
            // Rollback - delete CMS entry if the scheduler fails
            console.error(`Failed to create the schedule: ${scheduleId}. Rolling back...`);

            await this.deleteEntryUseCase.execute(model, scheduleId, {
                force: true,
                permanently: true
            });

            return Result.fail(new SchedulerServiceError(error as Error));
        }

        return Result.ok(scheduledAction);
    }

    /**
     * Updates an existing schedule (reschedule)
     */
    private async reschedule<T extends GenericRecord>(
        existing: IScheduledAction<T>,
        scheduleFor: Date,
        identity: Identity,
        payload?: T
    ): Promise<Result<IScheduledAction<T>, UseCaseAbstraction.Error>> {
        // Make sure we don't unset the existing payload.
        if (!payload) {
            payload = existing.payload as T;
        }

        // Update CMS entry
        const model = await this.modelProvider.get();
        const existingEntryId = ScheduledActionIdWithVersion.from(existing.id);
        const updateResult = await this.updateEntryUseCase.execute<IScheduledActionEntryValues<T>>(
            model,
            existingEntryId,
            {
                values: {
                    scheduledBy: {
                        id: identity.id,
                        type: identity.type,
                        displayName: identity.displayName
                    },
                    scheduledFor: scheduleFor.toISOString(),
                    payload
                }
            }
        );

        if (updateResult.isFail()) {
            return Result.fail(
                new ScheduledActionPersistenceError(new Error(updateResult.error.message))
            );
        }

        // Update the scheduler timer
        try {
            await this.schedulerService.update({
                id: existing.id,
                tenant: existing.tenant,
                namespace: existing.namespace,
                scheduleFor: new Date(scheduleFor)
            });
        } catch (error) {
            // Rollback - the timer still has the old time, and an action due later than its timer isn't run.
            console.error(`Failed to update the schedule: ${existingEntryId}. Rolling back...`);

            await this.updateEntryUseCase.execute<IScheduledActionEntryValues<T>>(
                model,
                existingEntryId,
                {
                    values: {
                        scheduledBy: { ...existing.scheduledBy },
                        scheduledFor: existing.scheduledFor.toISOString(),
                        payload: existing.payload
                    }
                }
            );

            return Result.fail(new SchedulerServiceError(error as Error));
        }

        return Result.ok({
            ...existing,
            scheduledBy: {
                id: identity.id,
                type: identity.type,
                displayName: identity.displayName
            },
            scheduledFor: scheduleFor,
            savedOn: new Date(updateResult.value.savedOn),
            payload
        });
    }
}

export const ScheduleActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ScheduleActionUseCaseImpl,
    dependencies: [
        IdentityContext,
        ScheduledActionModelProvider,
        SchedulerService,
        GetScheduledActionUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase,
        NamespaceHandlerExecutioner
    ]
});
