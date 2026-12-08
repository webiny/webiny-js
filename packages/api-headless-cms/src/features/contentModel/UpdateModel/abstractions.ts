import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { CmsModel } from "~/types/index.js";
import type { CmsModelUpdateInput } from "~/types/index.js";
import { type ModelSlugTakenError } from "~/domain/contentModel/errors.js";
import { ModelNotAuthorizedError } from "~/domain/contentModel/errors.js";
import { type ModelNotFoundError } from "~/domain/contentModel/errors.js";
import { type ModelValidationError } from "~/domain/contentModel/errors.js";
import { type ModelPersistenceError } from "~/domain/contentModel/errors.js";
import { ModelCannotUpdateCodeModelError } from "~/domain/contentModel/errors.js";
import { type GroupNotFoundError } from "~/domain/contentModelGroup/errors.js";
import { type GroupNotAuthorizedError } from "~/domain/contentModelGroup/errors.js";

/**
 * UpdateModel Use Case
 */
export interface IUpdateModelUseCase {
    execute(modelId: string, input: CmsModelUpdateInput): Promise<Result<CmsModel, UseCaseError>>;
}

export interface IUpdateModelUseCaseErrors {
    notFound: ModelNotFoundError;
    notAuthorized: ModelNotAuthorizedError;
    validation: ModelValidationError;
    alreadyExists: ModelSlugTakenError;
    persistence: ModelPersistenceError;
    updateCodeModel: ModelCannotUpdateCodeModelError;
    groupNotFound: GroupNotFoundError;
    groupNotAccessible: GroupNotAuthorizedError;
}

type UseCaseError = IUpdateModelUseCaseErrors[keyof IUpdateModelUseCaseErrors];

/** Update a content model. */
export const UpdateModelUseCase = createAbstraction<IUpdateModelUseCase>("UpdateModelUseCase");

export namespace UpdateModelUseCase {
    export type Interface = IUpdateModelUseCase;
    export type Input = CmsModelUpdateInput;

    export type Error = UseCaseError;
    export type Return = Promise<Result<CmsModel, UseCaseError>>;
}

/**
 * UpdateModelRepository - Validates domain rules and persists model updates.
 */
export interface IUpdateModelRepository {
    execute(model: CmsModel, original: CmsModel): Promise<Result<CmsModel, RepositoryError>>;
}

export interface IUpdateModelRepositoryErrors {
    alreadyExists: ModelSlugTakenError;
    validation: ModelValidationError;
    persistence: ModelPersistenceError;
    updateCodeModel: ModelCannotUpdateCodeModelError;
}

type RepositoryError = IUpdateModelRepositoryErrors[keyof IUpdateModelRepositoryErrors];

export const UpdateModelRepository =
    createAbstraction<IUpdateModelRepository>("UpdateModelRepository");

export namespace UpdateModelRepository {
    export type Interface = IUpdateModelRepository;
    export type Error = RepositoryError;
}
