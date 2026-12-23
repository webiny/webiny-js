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
    ScheduledActionModel
} from "~/shared/abstractions.js";
import { ScheduledActionNotFoundError, ScheduledActionPersistenceError } from "~/domain/errors.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ScheduledActionIdWithVersion } from "~/domain/ScheduledActionIdWithVersion.js";
import type { GenericRecord } from "@webiny/api/types.js";
import {
    AuthenticatedIdentity,
    IdentityContext
} from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";

/**
 * Executes a scheduled action
 *
 * Flow:
 * 1. Load scheduled action from CMS
 * 2. Find registered handler for namespace + actionType
 * 3. Execute handler
 * 4. Delete schedule entry on success
 * 5. Update entry with error on failure (for debugging/audit)
 */
class ExecuteScheduledActionUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private getScheduledActionUseCase: GetScheduledActionUseCase.Interface,
        private actionHandler: ScheduledActionHandler.Interface,
        private deleteEntryUseCase: DeleteEntryUseCase.Interface,
        private updateEntryUseCase: UpdateEntryUseCase.Interface,
        private model: ScheduledActionModel.Interface,
        private identityContext: IdentityContext.Interface,
        private logger: Logger.Interface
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
        const { id } = params;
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

        /**
         * A scheduler can deliver a request (for example, a retry) after the action was rescheduled.
         * That request carries the old time. Running it would execute the action early and delete
         * the record, so the request for the new time would find nothing.
         */
        if (params.scheduleFor !== undefined) {
            const requestedTimestamp = Date.parse(params.scheduleFor);
            const scheduledTimestamp = scheduledAction.scheduledFor.getTime();
            const eventTime = this.toSeconds(requestedTimestamp);
            const scheduledTime = this.toSeconds(scheduledTimestamp);
            if (eventTime === null || scheduledTime === null) {
                return Result.fail(
                    new ExecutionFailedError(
                        `Invalid scheduled action timestamp (event: "${params.scheduleFor}", stored: "${scheduledAction.scheduledFor}").`
                    )
                );
            }
            if (eventTime !== scheduledTime) {
                this.logger.info(
                    {
                        id,
                        requestedFor: params.scheduleFor,
                        scheduledFor: scheduledAction.scheduledFor.toISOString()
                    },
                    "Skipped an outdated scheduled action request."
                );
                return Result.ok();
            }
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
                this.model,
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
            const deleteResult = await this.deleteEntryUseCase.execute(this.model, scheduleId, {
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
                this.model,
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

    // Compare whole seconds, so a stored time that lost its milliseconds still matches.
    private toSeconds(time: number): number | null {
        return Number.isFinite(time) ? Math.floor(time / 1000) : null;
    }
}

export const ExecuteScheduledActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExecuteScheduledActionUseCaseImpl,
    dependencies: [
        GetScheduledActionUseCase,
        ScheduledActionHandler,
        DeleteEntryUseCase,
        UpdateEntryUseCase,
        ScheduledActionModel,
        IdentityContext,
        Logger
    ]
});
