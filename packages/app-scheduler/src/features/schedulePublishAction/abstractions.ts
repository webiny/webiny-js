import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SchedulerEntry } from "~/types.js";
import type { InvalidScheduleDateError } from "~/domain/errors.js";
import type { SchedulerNotAuthorizedError } from "~/domain/errors.js";

// Use Case

export interface ISchedulePublishActionParams {
    namespace: string;
    targetId: string;
    scheduleOn: Date;
}

export interface ISchedulePublishActionErrors {
    invalidDate: InvalidScheduleDateError;
    notAuthorized: SchedulerNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ISchedulePublishActionErrors[keyof ISchedulePublishActionErrors];

export interface ISchedulePublishActionUseCase {
    execute(params: ISchedulePublishActionParams): Promise<Result<SchedulerEntry, UseCaseError>>;
}

export const SchedulePublishActionUseCase = createAbstraction<ISchedulePublishActionUseCase>(
    "Scheduler/SchedulePublishActionUseCase"
);

export namespace SchedulePublishActionUseCase {
    export type Interface = ISchedulePublishActionUseCase;
    export type Params = ISchedulePublishActionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SchedulerEntry, UseCaseError>>;
}

// Gateway

export interface ISchedulePublishActionGatewayExecuteParams {
    namespace: string;
    targetId: string;
    scheduleOn: Date;
}

export interface ISchedulePublishActionGatewayExecuteResponse {
    item: SchedulerEntry;
}

export interface ISchedulePublishActionGateway {
    execute(
        params: ISchedulePublishActionGatewayExecuteParams
    ): Promise<ISchedulePublishActionGatewayExecuteResponse>;
}

export const SchedulePublishActionGateway = createAbstraction<ISchedulePublishActionGateway>(
    "Scheduler/SchedulePublishActionGateway"
);

export namespace SchedulePublishActionGateway {
    export type Interface = ISchedulePublishActionGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ISchedulePublishActionGatewayExecuteResponse>;
}
