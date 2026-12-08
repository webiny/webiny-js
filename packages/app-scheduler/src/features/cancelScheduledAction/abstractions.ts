import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ScheduledActionNotFoundError } from "~/domain/errors.js";
import type { SchedulerNotAuthorizedError } from "~/domain/errors.js";

// Use Case

export interface ICancelScheduledActionParams {
    namespace: string;
    /**
     * The id of the scheduled action.
     */
    id: string;
}

export interface ICancelScheduledActionErrors {
    notFound: ScheduledActionNotFoundError;
    notAuthorized: SchedulerNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICancelScheduledActionErrors[keyof ICancelScheduledActionErrors];

export interface ICancelScheduledActionUseCase {
    execute(params: ICancelScheduledActionParams): Promise<Result<void, UseCaseError>>;
}

export const CancelScheduledActionUseCase = createAbstraction<ICancelScheduledActionUseCase>(
    "Scheduler/CancelScheduledActionUseCase"
);

export namespace CancelScheduledActionUseCase {
    export type Interface = ICancelScheduledActionUseCase;
    export type Params = ICancelScheduledActionParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Gateway

export interface ICancelScheduledActionGatewayParams {
    namespace: string;
    id: string;
}

export interface ICancelScheduledActionGateway {
    execute(params: ICancelScheduledActionGatewayParams): Promise<void>;
}

export const CancelScheduledActionGateway = createAbstraction<ICancelScheduledActionGateway>(
    "Scheduler/CancelScheduledActionGateway"
);

export namespace CancelScheduledActionGateway {
    export type Interface = ICancelScheduledActionGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
