import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { ModelAlreadyExistsError } from "~/domain/contentModel/errors.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelNotFoundError } from "~/domain/contentModel/errors.js";
import type { ModelSlugTakenError } from "~/domain/contentModel/errors.js";
import type { ModelValidationError } from "~/domain/contentModel/errors.js";

export interface CloneModelParams {
    modelId: string;
    data: {
        name: string;
        singularApiName?: string;
        pluralApiName?: string;
        group?: string;
        icon?: string;
        description?: string;
    };
}

// Gateway

export interface ICloneModelGateway {
    execute(params: CloneModelParams): Promise<CmsModel>;
}

export const CloneModelGateway = createAbstraction<ICloneModelGateway>("CloneModelGateway");

export namespace CloneModelGateway {
    export type Interface = ICloneModelGateway;
    export type Params = CloneModelParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel>;
}

// Repository

export interface ICloneModelRepositoryErrors {
    notFound: ModelNotFoundError;
    validation: ModelValidationError;
    alreadyExists: ModelAlreadyExistsError;
    slugTaken: ModelSlugTakenError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICloneModelRepositoryErrors[keyof ICloneModelRepositoryErrors];

export interface ICloneModelRepository {
    execute(params: CloneModelParams): Promise<Result<CmsModel, RepositoryError>>;
}

export const CloneModelRepository =
    createAbstraction<ICloneModelRepository>("CloneModelRepository");

export namespace CloneModelRepository {
    export type Interface = ICloneModelRepository;
    export type Params = CloneModelParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel, RepositoryError>>;
}

// UseCase

export interface ICloneModelErrors {
    notFound: ModelNotFoundError;
    validation: ModelValidationError;
    alreadyExists: ModelAlreadyExistsError;
    slugTaken: ModelSlugTakenError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICloneModelErrors[keyof ICloneModelErrors];

export interface ICloneModelUseCase {
    execute(params: CloneModelParams): Promise<Result<CmsModel, UseCaseError>>;
}

export const CloneModelUseCase = createAbstraction<ICloneModelUseCase>("CloneModelUseCase");

export namespace CloneModelUseCase {
    export type Interface = ICloneModelUseCase;
    export type Params = CloneModelParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel, UseCaseError>>;
}
