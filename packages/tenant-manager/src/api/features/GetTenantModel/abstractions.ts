import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";

export interface IGetTenantModelOutput {
    /** The Tenant model. */
    model: CmsModel;
    /** Every model the Tenant model may reference, the Tenant model included. */
    models: CmsModel[];
}

export interface IGetTenantModelUseCaseErrors {
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
}

type UseCaseError = IGetTenantModelUseCaseErrors[keyof IGetTenantModelUseCaseErrors];

/**
 * The Tenant model, with root's other models, read from root's scope: the model exists only
 * there, since every tenant's entry lives in root's CMS. It checks no permission, because the
 * GraphQL schema is built from it before any permission is known.
 */
export interface IGetTenantModelUseCase {
    execute(): Promise<Result<IGetTenantModelOutput, UseCaseError>>;
}

export const GetTenantModelUseCase = createAbstraction<IGetTenantModelUseCase>(
    "TenantManager/GetTenantModelUseCase"
);

export namespace GetTenantModelUseCase {
    export type Interface = IGetTenantModelUseCase;
    export type Output = IGetTenantModelOutput;
    export type Error = UseCaseError;
}

/** Reads the Tenant model, with the other models, from the CMS of the scope it's resolved in. */
export interface IGetTenantModelRepository {
    execute(): Promise<Result<IGetTenantModelOutput, RepositoryError>>;
}

export interface IGetTenantModelRepositoryErrors {
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
}

type RepositoryError = IGetTenantModelRepositoryErrors[keyof IGetTenantModelRepositoryErrors];

export const GetTenantModelRepository = createAbstraction<IGetTenantModelRepository>(
    "TenantManager/GetTenantModelRepository"
);

export namespace GetTenantModelRepository {
    export type Interface = IGetTenantModelRepository;
    export type Output = IGetTenantModelOutput;
    export type Error = RepositoryError;
}
