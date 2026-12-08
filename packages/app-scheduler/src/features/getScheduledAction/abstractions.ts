import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { SchedulerEntry } from "~/types.js";
import type { ScheduledActionNotFoundError } from "~/domain/errors.js";
import type { SchedulerNotAuthorizedError } from "~/domain/errors.js";

// Use Case

export interface IGetScheduledActionParams {
    namespace: string;
    /**
     * The id of the record the action is scheduled for.
     */
    id: string;
}

export interface IGetScheduledActionErrors {
    notFound: ScheduledActionNotFoundError;
    notAuthorized: SchedulerNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetScheduledActionErrors[keyof IGetScheduledActionErrors];

export interface IGetScheduledActionUseCase {
    /**
     * Fails with `ScheduledActionNotFoundError` when nothing is scheduled for the record.
     */
    execute(params: IGetScheduledActionParams): Promise<Result<SchedulerEntry, UseCaseError>>;
}

export const GetScheduledActionUseCase = createAbstraction<IGetScheduledActionUseCase>(
    "Scheduler/GetScheduledActionUseCase"
);

export namespace GetScheduledActionUseCase {
    export type Interface = IGetScheduledActionUseCase;
    export type Params = IGetScheduledActionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<SchedulerEntry, UseCaseError>>;
}

// Gateway

export interface IGetScheduledActionGatewayExecuteParams {
    namespace: string;
    id: string;
}

export type IGetScheduledActionGatewayResponse = SchedulerEntry | null;

export interface IGetScheduledActionGateway {
    /**
     * Resolves with `null` when nothing is scheduled for the record.
     */
    execute(
        params: IGetScheduledActionGatewayExecuteParams
    ): Promise<IGetScheduledActionGatewayResponse>;
}

export const GetScheduledActionGateway = createAbstraction<IGetScheduledActionGateway>(
    "Scheduler/GetScheduledActionGateway"
);

export namespace GetScheduledActionGateway {
    export type Interface = IGetScheduledActionGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IGetScheduledActionGatewayResponse>;
}
