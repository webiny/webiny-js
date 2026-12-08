import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelNotFoundError } from "~/domain/contentModel/errors.js";

export interface IGetModelParams {
    modelId: string;
}

// Gateway

export interface IGetModelGateway {
    /** Resolves `null` when the API returns no model. */
    execute(params: IGetModelParams): Promise<CmsModel | null>;
}

export const GetModelGateway = createAbstraction<IGetModelGateway>("GetModelGateway");

export namespace GetModelGateway {
    export type Interface = IGetModelGateway;
    export type Params = IGetModelParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel | null>;
}

// Repository

export interface IGetModelRepositoryErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetModelRepositoryErrors[keyof IGetModelRepositoryErrors];

export interface IGetModelRepository {
    execute(params: IGetModelParams): Promise<Result<CmsModel, RepositoryError>>;
}

export const GetModelRepository = createAbstraction<IGetModelRepository>("GetModelRepository");

export namespace GetModelRepository {
    export type Interface = IGetModelRepository;
    export type Params = IGetModelParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel, RepositoryError>>;
}

// UseCase

export interface IGetModelErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetModelErrors[keyof IGetModelErrors];

export interface IGetModelUseCase {
    execute(params: IGetModelParams): Promise<Result<CmsModel, UseCaseError>>;
}

export const GetModelUseCase = createAbstraction<IGetModelUseCase>("GetModelUseCase");

export namespace GetModelUseCase {
    export type Interface = IGetModelUseCase;
    export type Params = IGetModelParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel, UseCaseError>>;
}
