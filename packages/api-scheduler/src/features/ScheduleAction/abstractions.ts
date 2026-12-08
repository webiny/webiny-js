import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { IScheduledAction } from "~/shared/abstractions.js";
import type { ScheduledActionType } from "~/shared/abstractions.js";
import { InvalidScheduleDateError } from "~/domain/errors.js";
import { ScheduledActionPersistenceError } from "~/domain/errors.js";
import { SchedulerServiceError } from "~/domain/errors.js";
import { NamespaceHandlerNotFoundError } from "~/domain/errors.js";
import { NotAuthorizedError } from "~/domain/errors.js";
import type { GenericRecord } from "@webiny/api/types.js";

/**
 * ScheduleActionUseCase - Schedule an action for future execution
 *
 * Handles both new schedules and rescheduling (update) automatically:
 * - If no schedule exists for the namespace+actionType+targetId combination: creates new schedule
 * - If schedule already exists: updates the existing schedule (reschedule)
 */

export interface IScheduleActionErrors {
    namespaceHandlerNotFound: NamespaceHandlerNotFoundError;
    notAuthorized: NotAuthorizedError;
    persistence: ScheduledActionPersistenceError;
    invalidDate: InvalidScheduleDateError;
    schedulerService: SchedulerServiceError;
}

export type ScheduleActionError = IScheduleActionErrors[keyof IScheduleActionErrors];

export interface IScheduleActionParams {
    tenant: string;
    namespace: string;
    targetId: string;
    actionType: ScheduledActionType;
    /**
     * Required unless `immediately` is set.
     */
    scheduleFor?: Date;
    immediately?: boolean;
}

export interface IScheduleActionUseCase {
    execute<T extends GenericRecord>(
        params: IScheduleActionParams
    ): Promise<Result<IScheduledAction<T>, ScheduleActionError>>;
}

/** Schedule an action for future execution. */
export const ScheduleActionUseCase = createAbstraction<IScheduleActionUseCase>(
    "Scheduler/ScheduleActionUseCase"
);

export namespace ScheduleActionUseCase {
    export type Interface = IScheduleActionUseCase;
    export type Params = IScheduleActionParams;
    export type Error = ScheduleActionError;
}
