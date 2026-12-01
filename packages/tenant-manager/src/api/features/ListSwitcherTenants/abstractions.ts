import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { Tenant } from "~/shared/Tenant.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";

export interface IListSwitcherTenantsInput {
    /**
     * Only tenants whose name contains this text.
     */
    search?: string;
}

/**
 * ListSwitcherTenants Use Case
 * Lists the enabled, installed tenants under the root tenant, sorted by name. For the tenant
 * switcher in the admin, so a root admin can open any tenant without going through Tenant Manager.
 */
export interface IListSwitcherTenantsUseCase {
    execute(input: IListSwitcherTenantsInput): Promise<Result<Tenant[], UseCaseError>>;
}

export interface IListSwitcherTenantsUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type UseCaseError = IListSwitcherTenantsUseCaseErrors[keyof IListSwitcherTenantsUseCaseErrors];

export const ListSwitcherTenantsUseCase = createAbstraction<IListSwitcherTenantsUseCase>(
    "TenantManager/ListSwitcherTenantsUseCase"
);

export namespace ListSwitcherTenantsUseCase {
    export type Interface = IListSwitcherTenantsUseCase;
    export type Input = IListSwitcherTenantsInput;
    export type Error = UseCaseError;
}

export interface IListSwitcherTenantsRepository {
    execute(input: IListSwitcherTenantsInput): Promise<Result<Tenant[], RepositoryError>>;
}

export interface IListSwitcherTenantsRepositoryErrors {
    persistence: TenantPersistenceError;
    modelNotFound: TenantModelNotFoundError;
}

type RepositoryError =
    IListSwitcherTenantsRepositoryErrors[keyof IListSwitcherTenantsRepositoryErrors];

export const ListSwitcherTenantsRepository = createAbstraction<IListSwitcherTenantsRepository>(
    "TenantManager/ListSwitcherTenantsRepository"
);

export namespace ListSwitcherTenantsRepository {
    export type Interface = IListSwitcherTenantsRepository;
    export type Input = IListSwitcherTenantsInput;
    export type Error = RepositoryError;
}
