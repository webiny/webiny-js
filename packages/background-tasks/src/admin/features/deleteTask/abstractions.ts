import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TaskNotFoundError } from "~/admin/domain/errors.js";

// Use Case

export interface IDeleteTaskErrors {
    notFound: TaskNotFoundError;
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteTaskErrors[keyof IDeleteTaskErrors];

export interface IDeleteTaskUseCase {
    execute(id: string): Promise<Result<boolean, UseCaseError>>;
}

export const DeleteTaskUseCase = createAbstraction<IDeleteTaskUseCase>("DeleteTaskUseCase");

export namespace DeleteTaskUseCase {
    export type Interface = IDeleteTaskUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<boolean, UseCaseError>>;
}

// Gateway

export interface IDeleteTaskGateway {
    execute(id: string): Promise<boolean>;
}

export const DeleteTaskGateway = createAbstraction<IDeleteTaskGateway>("DeleteTaskGateway");

export namespace DeleteTaskGateway {
    export type Interface = IDeleteTaskGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}
