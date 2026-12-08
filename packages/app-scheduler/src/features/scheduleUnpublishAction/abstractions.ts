import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SchedulerEntry } from "~/types.js";
import type { InvalidScheduleDateError } from "~/domain/errors.js";
import type { SchedulerNotAuthorizedError } from "~/domain/errors.js";

// Use Case

export interface IScheduleUnpublishActionParams {
    namespace: string;
    targetId: string;
    scheduleOn: Date;
}

export interface IScheduleUnpublishActionErrors {
    invalidDate: InvalidScheduleDateError;
    notAuthorized: SchedulerNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IScheduleUnpublishActionErrors[keyof IScheduleUnpublishActionErrors];

export interface IScheduleUnpublishActionUseCase {
    execute(params: IScheduleUnpublishActionParams): Promise<Result<SchedulerEntry, UseCaseError>>;
}

export const ScheduleUnpublishActionUseCase = createAbstraction<IScheduleUnpublishActionUseCase>(
    "Scheduler/ScheduleUnpublishActionUseCase"
);

export namespace ScheduleUnpublishActionUseCase {
    export type Interface = IScheduleUnpublishActionUseCase;
    export type Params = IScheduleUnpublishActionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SchedulerEntry, UseCaseError>>;
}

// Gateway

export interface IScheduleUnpublishActionGatewayExecuteParams {
    namespace: string;
    targetId: string;
    scheduleOn: Date;
}

export interface IScheduleUnpublishActionGatewayExecuteResponse {
    item: SchedulerEntry;
}

export interface IScheduleUnpublishActionGateway {
    execute(
        params: IScheduleUnpublishActionGatewayExecuteParams
    ): Promise<IScheduleUnpublishActionGatewayExecuteResponse>;
}

export const ScheduleUnpublishActionGateway = createAbstraction<IScheduleUnpublishActionGateway>(
    "Scheduler/ScheduleUnpublishActionGateway"
);

export namespace ScheduleUnpublishActionGateway {
    export type Interface = IScheduleUnpublishActionGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IScheduleUnpublishActionGatewayExecuteResponse>;
}
