import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";
import type { TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "~/shared/Tenant.js";

export interface IListTenantsInput {
    /** Every tenant below the current one, at any depth, not only its direct children. */
    descendants?: boolean;
    /** The most tenants to return (default 50, at most 1000). */
    limit?: number;
    /** The cursor of the previous page. */
    after?: string | null;
}

export interface IListTenantsOutput {
    tenants: Tenant[];
    meta: {
        /** Pass as `after` to get the next page; `null` on the last page. */
        cursor: string | null;
        hasMoreItems: boolean;
    };
}

export interface IListTenantsUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
}

type UseCaseError = IListTenantsUseCaseErrors[keyof IListTenantsUseCaseErrors];

/**
 * Lists the tenants the current tenant created (its direct children), or with `descendants` every
 * tenant below it, installed or not, a page at a time. Their entries are read from root's CMS.
 */
export interface IListTenantsUseCase {
    execute(input?: IListTenantsInput): Promise<Result<IListTenantsOutput, UseCaseError>>;
}

export const ListTenantsUseCase = createAbstraction<IListTenantsUseCase>(
    "TenantManager/ListTenantsUseCase"
);

export namespace ListTenantsUseCase {
    export type Interface = IListTenantsUseCase;
    export type Input = IListTenantsInput;
    export type Output = IListTenantsOutput;
    export type Error = UseCaseError;
}

export interface IListTenantsRepositoryParams {
    /** The tenant to list below: its id and its path. */
    parent: { id: string; path: TenantPath };
    /** Every tenant below `parent`, at any depth, not only its direct children. */
    descendants: boolean;
    limit: number;
    after?: string;
}

export interface IListTenantsRepositoryErrors {
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
}

type RepositoryError = IListTenantsRepositoryErrors[keyof IListTenantsRepositoryErrors];

/**
 * ListTenantsRepository - Reads a page of the tenants below a tenant from the CMS of the scope it's
 * resolved in. The use case resolves it in root's scope, where every tenant's entry lives.
 */
export interface IListTenantsRepository {
    list(
        params: IListTenantsRepositoryParams
    ): Promise<Result<IListTenantsOutput, RepositoryError>>;
}

export const ListTenantsRepository = createAbstraction<IListTenantsRepository>(
    "TenantManager/ListTenantsRepository"
);

export namespace ListTenantsRepository {
    export type Interface = IListTenantsRepository;
    export type Params = IListTenantsRepositoryParams;
    export type Error = RepositoryError;
}
