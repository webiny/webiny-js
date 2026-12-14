import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { Tenant } from "~/shared/Tenant.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";

export interface IListAccessibleTenantsInput {
    /**
     * Only tenants whose name contains this text.
     */
    search?: string;
    /**
     * At most this many tenants, up to 50 (the default). A user's own tenants are always listed
     * whole.
     */
    limit?: number;
}

export interface IListAccessibleTenantsRepositoryInput extends IListAccessibleTenantsInput {
    /**
     * Only these tenants. Without it, every tenant under root.
     */
    tenantIds?: string[];
}

/**
 * ListAccessibleTenants Use Case
 * Lists the enabled, installed tenants the current identity can open, sorted by name. A root
 * admin gets every tenant under root, so they can open any tenant without going through Tenant
 * Manager. Anyone else gets the tenants they have a user record in, which brings their logos.
 */
export interface IListAccessibleTenantsUseCase {
    execute(input: IListAccessibleTenantsInput): Promise<Result<Tenant[], UseCaseError>>;
}

export interface IListAccessibleTenantsUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type UseCaseError = IListAccessibleTenantsUseCaseErrors[keyof IListAccessibleTenantsUseCaseErrors];

export const ListAccessibleTenantsUseCase = createAbstraction<IListAccessibleTenantsUseCase>(
    "TenantManager/ListAccessibleTenantsUseCase"
);

export namespace ListAccessibleTenantsUseCase {
    export type Interface = IListAccessibleTenantsUseCase;
    export type Input = IListAccessibleTenantsInput;
    export type Error = UseCaseError;
}

export interface IListAccessibleTenantsRepository {
    execute(
        input: IListAccessibleTenantsRepositoryInput
    ): Promise<Result<Tenant[], RepositoryError>>;
}

export interface IListAccessibleTenantsRepositoryErrors {
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type RepositoryError =
    IListAccessibleTenantsRepositoryErrors[keyof IListAccessibleTenantsRepositoryErrors];

export const ListAccessibleTenantsRepository = createAbstraction<IListAccessibleTenantsRepository>(
    "TenantManager/ListAccessibleTenantsRepository"
);

export namespace ListAccessibleTenantsRepository {
    export type Interface = IListAccessibleTenantsRepository;
    export type Input = IListAccessibleTenantsRepositoryInput;
    export type Error = RepositoryError;
}
