import { Result } from "@webiny/feature/api";
import {
    ExecuteScheduledActionUseCase as UseCaseAbstraction,
    ExecutionFailedError,
    HandlerNotFoundError
} from "./abstractions.js";
import { GetScheduledActionUseCase } from "~/features/GetScheduledAction/abstractions.js";
import {
    type IScheduledAction,
    ScheduledActionHandler,
    ScheduledActionModelProvider
} from "~/shared/abstractions.js";
import { ScheduledActionNotFoundError, ScheduledActionPersistenceError } from "~/domain/errors.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ScheduledAction } from "~/domain/ScheduledAction.js";
import { ScheduledActionIdWithVersion } from "~/domain/ScheduledActionIdWithVersion.js";
import type { GenericRecord } from "@webiny/api/types.js";
import {
    AuthenticatedIdentity,
    IdentityContext
} from "@webiny/api-core/features/security/IdentityContext/index.js";

/**
 * Executes a scheduled action
 *
 * Flow:
 * 1. Load scheduled action from CMS
 * 2. Do nothing if it was postponed since the schedule that fired was set
 * 3. Find registered handler for namespace + actionType
 * 4. Execute handler
 * 5. Delete schedule entry on success
 * 6. Update entry with error on failure (for debugging/audit)
 */
class ExecuteScheduledActionUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private getScheduledActionUseCase: GetScheduledActionUseCase.Interface,
        private actionHandler: ScheduledActionHandler.Interface,
        private deleteEntryUseCase: DeleteEntryUseCase.Interface,
        private updateEntryUseCase: UpdateEntryUseCase.Interface,
        private modelProvider: ScheduledActionModelProvider.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    public async execute<T extends GenericRecord>(
        params: UseCaseAbstraction.Params
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        return this.identityContext.withoutAuthorization(async () => {
            return this.executeAction<T>(params);
        });
    }

    private async executeAction<T extends GenericRecord>(
        params: UseCaseAbstraction.Params
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        const { id, firedFor } = params;
        const model = await this.modelProvider.get();
        // Load scheduled action
        const getResult = await this.getScheduledActionUseCase.execute<T>(params);

        if (getResult.isFail()) {
            const error = getResult.error;

            if (error.code === "Scheduler/ScheduledAction/NotFound") {
                return Result.fail(new ScheduledActionNotFoundError(id));
            }

            return Result.fail(error);
        }
        const scheduledAction = getResult.value;

        // Rescheduling can't take back a schedule that is firing already, or is tried again.
        if (firedFor && ScheduledAction.fromStored(scheduledAction).isPostponedFrom(firedFor)) {
            return Result.ok();
        }

        /**
         * When executing the scheduled action, we need a user which has access to perform the action.
         * We will set a user which created the scheduled action as the execution user.
         */
        const scheduledBy = scheduledAction.scheduledBy;
        this.identityContext.setIdentity(
            new AuthenticatedIdentity({
                id: scheduledBy.id,
                type: scheduledBy.type,
                displayName: scheduledBy.displayName ?? "",
                context: {
                    canAccessTenant: true
                }
            })
        );

        const scheduleId = ScheduledActionIdWithVersion.from(id);

        // Check if the handler can handle this action
        if (!this.actionHandler.canHandle(scheduledAction.namespace, scheduledAction.actionType)) {
            const error = new HandlerNotFoundError(
                scheduledAction.namespace,
                scheduledAction.actionType
            );

            // Update entry with error for debugging
            const updateResult = await this.updateEntryUseCase.execute<IScheduledAction<T>>(
                model,
                scheduleId,
                {
                    values: {
                        error: error.message
                    }
                }
            );
            if (updateResult.isFail()) {
                return Result.fail({
                    ...updateResult.error,
                    message: `Failed to update error to a scheduled action (${scheduleId}): ${updateResult.error.message}`
                } as unknown as UseCaseAbstraction.Error);
            }

            return Result.fail(error);
        }

        // Execute handler
        try {
            await this.actionHandler.handle(scheduledAction);

            // Delete schedule entry on success
            const deleteResult = await this.deleteEntryUseCase.execute(model, scheduleId, {
                force: true,
                permanently: true
            });

            if (deleteResult.isFail()) {
                return Result.fail(
                    new ScheduledActionPersistenceError(new Error(deleteResult.error.message))
                );
            }

            return Result.ok();
        } catch (error) {
            const executionError = new ExecutionFailedError(
                `Failed to execute scheduled action: ${(error as Error).message}`,
                error as Error
            );

            // Update entry with error for debugging
            const updateResult = await this.updateEntryUseCase.execute<IScheduledAction<T>>(
                model,
                scheduleId,
                {
                    values: {
                        error: executionError.message
                    }
                }
            );
            if (updateResult.isFail()) {
                return Result.fail({
                    ...updateResult.error,
                    message: `Failed to update error to a scheduled action: ${updateResult.error.message}`
                } as unknown as UseCaseAbstraction.Error);
            }

            return Result.fail(executionError);
        }
    }
}

export const ExecuteScheduledActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExecuteScheduledActionUseCaseImpl,
    dependencies: [
        GetScheduledActionUseCase,
        ScheduledActionHandler,
        DeleteEntryUseCase,
        UpdateEntryUseCase,
        ScheduledActionModelProvider,
        IdentityContext
    ]
});
