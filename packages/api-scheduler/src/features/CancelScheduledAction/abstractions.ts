import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "~/domain/errors.js";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import { ScheduledActionPersistenceError } from "~/domain/errors.js";
import { SchedulerServiceError } from "~/domain/errors.js";

/**
 * CancelScheduledActionUseCase - Cancel a scheduled action
 *
 * Cancels both the CMS entry and the scheduler timer.
 * Used when a user manually cancels a scheduled action or when business logic
 * determines the action should no longer execute.
 */

export interface ICancelScheduledActionErrors {
    notFound: ScheduledActionNotFoundError;
    persistence: ScheduledActionPersistenceError;
    schedulerService: SchedulerServiceError;
    unauthorized: NotAuthorizedError;
}

type CancelScheduledActionError = ICancelScheduledActionErrors[keyof ICancelScheduledActionErrors];
export interface ICancelScheduledActionUseCaseParams {
    namespace: string;
    id: string;
    tenant: string;
}
export interface ICancelScheduledActionUseCase {
    execute(
        params: ICancelScheduledActionUseCaseParams
    ): Promise<Result<boolean, CancelScheduledActionError>>;
}

/** Cancel a scheduled action. */
export const CancelScheduledActionUseCase = createAbstraction<ICancelScheduledActionUseCase>(
    "Scheduler/CancelScheduledActionUseCase"
);

export namespace CancelScheduledActionUseCase {
    export type Interface = ICancelScheduledActionUseCase;
    export type Error = CancelScheduledActionError;
    export type Params = ICancelScheduledActionUseCaseParams;
}
