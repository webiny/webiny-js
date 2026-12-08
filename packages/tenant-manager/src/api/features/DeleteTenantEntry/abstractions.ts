import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantHasChildrenError } from "../../domain/errors.js";
import type { TenantModelNotFoundError } from "../../domain/errors.js";
import type { TenantNotChildError } from "../../domain/errors.js";
import type { TenantNotFoundError } from "../../domain/errors.js";
import type { TenantPersistenceError } from "../../domain/errors.js";

export interface IDeleteTenantEntryUseCaseErrors {
    notAuthorized: NotAuthorizedError;
    notFound: TenantNotFoundError;
    notChild: TenantNotChildError;
    hasChildren: TenantHasChildrenError;
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
}

type UseCaseError = IDeleteTenantEntryUseCaseErrors[keyof IDeleteTenantEntryUseCaseErrors];

/**
 * Deletes a tenant below the current one, through its entry in root's CMS: deleting the entry
 * deletes the tenant (see DeleteTenantOnEntryDelete), and is refused while it has sub-tenants.
 */
export interface IDeleteTenantEntryUseCase {
    execute(tenantId: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteTenantEntryUseCase = createAbstraction<IDeleteTenantEntryUseCase>(
    "TenantManager/DeleteTenantEntryUseCase"
);

export namespace DeleteTenantEntryUseCase {
    export type Interface = IDeleteTenantEntryUseCase;
    export type Error = UseCaseError;
}

export interface IDeleteTenantEntryRepositoryErrors {
    modelNotFound: TenantModelNotFoundError;
    persistence: TenantPersistenceError;
    /* Refusals from the entry's delete handlers (see CheckTenantOnEntryBeforeDeleteHandler). */
    notAuthorized: NotAuthorizedError;
    notFound: TenantNotFoundError;
    notChild: TenantNotChildError;
    hasChildren: TenantHasChildrenError;
}

type RepositoryError = IDeleteTenantEntryRepositoryErrors[keyof IDeleteTenantEntryRepositoryErrors];

/**
 * Permanently deletes a tenant's entry from the CMS of the scope it's resolved in (the use case
 * resolves it in root's scope). The entry's delete handlers delete the tenant, and refuse when
 * the current identity may not delete it.
 */
export interface IDeleteTenantEntryRepository {
    execute(tenantId: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteTenantEntryRepository = createAbstraction<IDeleteTenantEntryRepository>(
    "TenantManager/DeleteTenantEntryRepository"
);

export namespace DeleteTenantEntryRepository {
    export type Interface = IDeleteTenantEntryRepository;
    export type Error = RepositoryError;
}
