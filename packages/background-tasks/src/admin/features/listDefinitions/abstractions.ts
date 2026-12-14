import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { BackgroundTaskNotAuthorizedError } from "~/admin/domain/errors.js";
import type { TaskDefinition } from "~/admin/shared/types.js";

// Use Case

export interface IListDefinitionsErrors {
    notAuthorized: BackgroundTaskNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListDefinitionsErrors[keyof IListDefinitionsErrors];

export interface IListDefinitionsUseCase {
    execute(): Promise<Result<TaskDefinition[], UseCaseError>>;
}

export const ListDefinitionsUseCase =
    createAbstraction<IListDefinitionsUseCase>("ListDefinitionsUseCase");

export namespace ListDefinitionsUseCase {
    export type Interface = IListDefinitionsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<TaskDefinition[], UseCaseError>>;
}

// Gateway

export interface IListDefinitionsGateway {
    execute(): Promise<TaskDefinition[]>;
}

export const ListDefinitionsGateway =
    createAbstraction<IListDefinitionsGateway>("ListDefinitionsGateway");

export namespace ListDefinitionsGateway {
    export type Interface = IListDefinitionsGateway;
    // Thrown, never returned: the use case turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<TaskDefinition[]>;
}
