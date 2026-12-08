import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { ModelAlreadyExistsError } from "~/domain/contentModel/errors.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelSlugTakenError } from "~/domain/contentModel/errors.js";
import type { ModelValidationError } from "~/domain/contentModel/errors.js";

export interface CreateModelParams {
    name: string;
    singularApiName: string;
    pluralApiName?: string;
    group: string;
    icon?: string;
    description?: string;
    defaultFields?: boolean;
    tags?: string[];
}

// Gateway

export interface ICreateModelGateway {
    execute(params: CreateModelParams): Promise<CmsModel>;
}

export const CreateModelGateway = createAbstraction<ICreateModelGateway>("CreateModelGateway");

export namespace CreateModelGateway {
    export type Interface = ICreateModelGateway;
    export type Params = CreateModelParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel>;
}

// Repository

export interface ICreateModelRepositoryErrors {
    validation: ModelValidationError;
    alreadyExists: ModelAlreadyExistsError;
    slugTaken: ModelSlugTakenError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICreateModelRepositoryErrors[keyof ICreateModelRepositoryErrors];

export interface ICreateModelRepository {
    execute(params: CreateModelParams): Promise<Result<CmsModel, RepositoryError>>;
}

export const CreateModelRepository =
    createAbstraction<ICreateModelRepository>("CreateModelRepository");

export namespace CreateModelRepository {
    export type Interface = ICreateModelRepository;
    export type Params = CreateModelParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel, RepositoryError>>;
}

// UseCase

export interface ICreateModelErrors {
    validation: ModelValidationError;
    alreadyExists: ModelAlreadyExistsError;
    slugTaken: ModelSlugTakenError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreateModelErrors[keyof ICreateModelErrors];

export interface ICreateModelUseCase {
    execute(params: CreateModelParams): Promise<Result<CmsModel, UseCaseError>>;
}

export const CreateModelUseCase = createAbstraction<ICreateModelUseCase>("CreateModelUseCase");

export namespace CreateModelUseCase {
    export type Interface = ICreateModelUseCase;
    export type Params = CreateModelParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel, UseCaseError>>;
}
