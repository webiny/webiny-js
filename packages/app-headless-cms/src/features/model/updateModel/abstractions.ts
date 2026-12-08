import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsModel } from "~/types.js";
import type { ModelCannotUpdateCodeModelError } from "~/domain/contentModel/errors.js";
import type { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import type { ModelNotFoundError } from "~/domain/contentModel/errors.js";
import type { ModelValidationError } from "~/domain/contentModel/errors.js";

export interface UpdateModelParams {
    modelId: string;
    data: {
        name?: string;
        group?: string;
        layout?: any;
        fields?: any[];
        tags?: string[];
        settings?: Record<string, any>;
        description?: string;
        titleFieldId?: string | null;
        descriptionFieldId?: string | null;
        imageFieldId?: string | null;
        icon?: string;
    };
}

// Gateway

export interface IUpdateModelGateway {
    execute(params: UpdateModelParams): Promise<CmsModel>;
}

export const UpdateModelGateway = createAbstraction<IUpdateModelGateway>("UpdateModelGateway");

export namespace UpdateModelGateway {
    export type Interface = IUpdateModelGateway;
    export type Params = UpdateModelParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<CmsModel>;
}

// Repository

export interface IUpdateModelRepositoryErrors {
    notFound: ModelNotFoundError;
    validation: ModelValidationError;
    cannotUpdateCodeModel: ModelCannotUpdateCodeModelError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUpdateModelRepositoryErrors[keyof IUpdateModelRepositoryErrors];

export interface IUpdateModelRepository {
    execute(params: UpdateModelParams): Promise<Result<CmsModel, RepositoryError>>;
}

export const UpdateModelRepository =
    createAbstraction<IUpdateModelRepository>("UpdateModelRepository");

export namespace UpdateModelRepository {
    export type Interface = IUpdateModelRepository;
    export type Params = UpdateModelParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<CmsModel, RepositoryError>>;
}

// UseCase

export interface IUpdateModelErrors {
    notFound: ModelNotFoundError;
    validation: ModelValidationError;
    cannotUpdateCodeModel: ModelCannotUpdateCodeModelError;
    notAuthorized: ModelNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateModelErrors[keyof IUpdateModelErrors];

export interface IUpdateModelUseCase {
    execute(params: UpdateModelParams): Promise<Result<CmsModel, UseCaseError>>;
}

export const UpdateModelUseCase = createAbstraction<IUpdateModelUseCase>("UpdateModelUseCase");

export namespace UpdateModelUseCase {
    export type Interface = IUpdateModelUseCase;
    export type Params = UpdateModelParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel, UseCaseError>>;
}
