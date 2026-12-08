import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { Tenant } from "../../../shared/Tenant.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { type TenantNotFoundError } from "../../domain/errors.js";
import { type TenantPersistenceError } from "../../domain/errors.js";

/**
 * Reads a tenant's Tenant Manager entry from root's CMS, where every tenant's entry lives. It checks
 * no permission: the use cases that call it authorize the caller first.
 */
export interface IGetTenantByIdUseCase {
    execute(id: string): Promise<Result<Tenant, UseCaseError>>;
}

export interface IGetTenantByIdUseCaseErrors {
    notFound: TenantNotFoundError;
    persistence: TenantPersistenceError;
    modelNotFoundError: TenantModelNotFoundError;
}

type UseCaseError = IGetTenantByIdUseCaseErrors[keyof IGetTenantByIdUseCaseErrors];

export const GetTenantByIdUseCase = createAbstraction<IGetTenantByIdUseCase>(
    "TenantManager/GetTenantByIdUseCase"
);

export namespace GetTenantByIdUseCase {
    export type Interface = IGetTenantByIdUseCase;
    export type Error = UseCaseError;
}

/**
 * GetTenantByIdRepository - Retrieves a tenant from storage.
 */
export interface IGetTenantByIdRepository {
    execute(id: string): Promise<Result<Tenant, RepositoryError>>;
}

export interface IGetTenantByIdRepositoryErrors {
    notFound: TenantNotFoundError;
    persistence: TenantPersistenceError;
    modelNotFoundError: TenantModelNotFoundError;
}

type RepositoryError = IGetTenantByIdRepositoryErrors[keyof IGetTenantByIdRepositoryErrors];

export const GetTenantByIdRepository = createAbstraction<IGetTenantByIdRepository>(
    "TenantManager/GetTenantByIdRepository"
);

export namespace GetTenantByIdRepository {
    export type Interface = IGetTenantByIdRepository;
    export type Error = RepositoryError;
}
