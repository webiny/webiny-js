import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { GroupCannotDeleteCodeDefinedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupHasModelsError } from "~/domain/contentModelGroup/errors.js";
import type { GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";
import type { GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";

// Use Case

export interface IDeleteModelGroupErrors {
    notFound: GroupNotFoundError;
    hasModels: GroupHasModelsError;
    cannotDeleteCodeDefined: GroupCannotDeleteCodeDefinedError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteModelGroupErrors[keyof IDeleteModelGroupErrors];

export interface IDeleteModelGroupUseCase {
    execute: (id: string) => Promise<Result<void, UseCaseError>>;
}

export const DeleteModelGroupUseCase =
    createAbstraction<IDeleteModelGroupUseCase>("DeleteModelGroupUseCase");

export namespace DeleteModelGroupUseCase {
    export type Interface = IDeleteModelGroupUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IDeleteModelGroupRepositoryErrors {
    notFound: GroupNotFoundError;
    hasModels: GroupHasModelsError;
    cannotDeleteCodeDefined: GroupCannotDeleteCodeDefinedError;
    notAuthorized: GroupNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDeleteModelGroupRepositoryErrors[keyof IDeleteModelGroupRepositoryErrors];

export interface IDeleteModelGroupRepository {
    execute: (id: string) => Promise<Result<void, RepositoryError>>;
}

export const DeleteModelGroupRepository = createAbstraction<IDeleteModelGroupRepository>(
    "DeleteModelGroupRepository"
);

export namespace DeleteModelGroupRepository {
    export type Interface = IDeleteModelGroupRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IDeleteModelGroupGateway {
    execute: (id: string) => Promise<void>;
}

export const DeleteModelGroupGateway =
    createAbstraction<IDeleteModelGroupGateway>("DeleteModelGroupGateway");

export namespace DeleteModelGroupGateway {
    export type Interface = IDeleteModelGroupGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<void>;
}
