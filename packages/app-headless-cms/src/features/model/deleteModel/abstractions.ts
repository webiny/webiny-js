import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ModelCannotDeleteCodeModelError } from "~/domain/contentModel/errors.js";
import type { ModelCannotDeleteHasEntriesError } from "~/domain/contentModel/errors.js";
import type { ModelCannotDeleteHasEntriesInTrashError } from "~/domain/contentModel/errors.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelNotFoundError } from "~/domain/contentModel/errors.js";

export interface DeleteModelResult {
    id: string;
    status: string;
    deleted: number;
    total: number;
}

// Gateway

export interface IDeleteModelGateway {
    execute(modelId: string, confirmation: string): Promise<DeleteModelResult>;
}

export const DeleteModelGateway = createAbstraction<IDeleteModelGateway>("DeleteModelGateway");

export namespace DeleteModelGateway {
    export type Interface = IDeleteModelGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<DeleteModelResult>;
}

// Repository

export interface IDeleteModelRepositoryErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    cannotDeleteCodeModel: ModelCannotDeleteCodeModelError;
    hasEntries: ModelCannotDeleteHasEntriesError;
    hasEntriesInTrash: ModelCannotDeleteHasEntriesInTrashError;
    domain: DomainError;
}

type RepositoryError = IDeleteModelRepositoryErrors[keyof IDeleteModelRepositoryErrors];

export interface IDeleteModelRepository {
    execute(
        modelId: string,
        confirmation: string
    ): Promise<Result<DeleteModelResult, RepositoryError>>;
}

export const DeleteModelRepository =
    createAbstraction<IDeleteModelRepository>("DeleteModelRepository");

export namespace DeleteModelRepository {
    export type Interface = IDeleteModelRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<DeleteModelResult, RepositoryError>>;
}

// UseCase

/*
 * A backend extension can refuse the delete with its own code (for example the workflows'
 * `Workflows/Model/BoundToWorkflow`). It arrives as a `DomainError` with that code and data.
 */
export interface IDeleteModelErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    cannotDeleteCodeModel: ModelCannotDeleteCodeModelError;
    hasEntries: ModelCannotDeleteHasEntriesError;
    hasEntriesInTrash: ModelCannotDeleteHasEntriesInTrashError;
    domain: DomainError;
}

type UseCaseError = IDeleteModelErrors[keyof IDeleteModelErrors];

export interface IDeleteModelUseCase {
    execute(
        modelId: string,
        confirmation: string
    ): Promise<Result<DeleteModelResult, UseCaseError>>;
}

export const DeleteModelUseCase = createAbstraction<IDeleteModelUseCase>("DeleteModelUseCase");

export namespace DeleteModelUseCase {
    export type Interface = IDeleteModelUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<DeleteModelResult, UseCaseError>>;
    export type Value = DeleteModelResult;
}
