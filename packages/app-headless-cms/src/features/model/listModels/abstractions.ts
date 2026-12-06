import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";

// Gateway

export interface IListModelsGateway {
    execute(): Promise<CmsModel[]>;
}

export const ListModelsGateway = createAbstraction<IListModelsGateway>("ListModelsGateway");

export namespace ListModelsGateway {
    export type Interface = IListModelsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel[]>;
}

// Repository

export interface IListModelsRepositoryErrors {
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListModelsRepositoryErrors[keyof IListModelsRepositoryErrors];

export interface IListModelsRepository {
    execute(): Promise<Result<CmsModel[], RepositoryError>>;
}

export const ListModelsRepository =
    createAbstraction<IListModelsRepository>("ListModelsRepository");

export namespace ListModelsRepository {
    export type Interface = IListModelsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel[], RepositoryError>>;
}

// UseCase

export interface IListModelsErrors {
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListModelsErrors[keyof IListModelsErrors];

export interface IListModelsUseCase {
    execute(): Promise<Result<CmsModel[], UseCaseError>>;
}

export const ListModelsUseCase = createAbstraction<IListModelsUseCase>("ListModelsUseCase");

export namespace ListModelsUseCase {
    export type Interface = IListModelsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel[], UseCaseError>>;
}
