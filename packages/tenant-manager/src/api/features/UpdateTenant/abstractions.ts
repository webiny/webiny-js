import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { Tenant } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { type TenantNotChildError } from "../../domain/errors.js";
import { type TenantNotFoundError } from "../../domain/errors.js";
import { type TenantPersistenceError } from "../../domain/errors.js";

/**
 * UpdateTenant Use Case
 */
export interface UpdateTenantInput extends Partial<TenantValues> {}

/**
 * Updates a tenant's entry, for the current identity: only a tenant below the current one. Never
 * changes the tenant's parent.
 */
export interface IUpdateTenantUseCase {
    execute(id: string, input: UpdateTenantInput): Promise<Result<Tenant, UseCaseError>>;
}

export interface IUpdateTenantUseCaseErrors {
    notFound: TenantNotFoundError;
    persistence: TenantPersistenceError;
    modelNotFoundError: TenantModelNotFoundError;
    notAuthorized: NotAuthorizedError;
    notChild: TenantNotChildError;
}

type UseCaseError = IUpdateTenantUseCaseErrors[keyof IUpdateTenantUseCaseErrors];

export const UpdateTenantUseCase = createAbstraction<IUpdateTenantUseCase>(
    "TenantManager/UpdateTenantUseCase"
);

export namespace UpdateTenantUseCase {
    export type Interface = IUpdateTenantUseCase;
    export type Error = UseCaseError;
}

/**
 * UpdateTenantRepository - Updates a tenant in storage.
 */
export interface IUpdateTenantRepository {
    execute(id: string, input: UpdateTenantInput): Promise<Result<Tenant, RepositoryError>>;
}

export interface IUpdateTenantRepositoryErrors {
    notFound: TenantNotFoundError;
    persistence: TenantPersistenceError;
}

type RepositoryError = IUpdateTenantRepositoryErrors[keyof IUpdateTenantRepositoryErrors];

export const UpdateTenantRepository = createAbstraction<IUpdateTenantRepository>(
    "TenantManager/UpdateTenantRepository"
);

export namespace UpdateTenantRepository {
    export type Interface = IUpdateTenantRepository;
    export type Error = RepositoryError;
}
