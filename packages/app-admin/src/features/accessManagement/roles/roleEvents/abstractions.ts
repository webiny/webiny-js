import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { RoleNotAuthorizedError } from "~/domain/role/errors.js";
import type { RoleNotFoundError } from "~/domain/role/errors.js";

export interface IRefreshRoleInCacheRepositoryErrors {
    notFound: RoleNotFoundError;
    notAuthorized: RoleNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IRefreshRoleInCacheRepositoryErrors[keyof IRefreshRoleInCacheRepositoryErrors];

export interface IRefreshRoleInCacheRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

/** Reads a role back by id and puts it into the roles list, replacing the copy the list has. */
export const RefreshRoleInCacheRepository = createAbstraction<IRefreshRoleInCacheRepository>(
    "AccessManagement/RefreshRoleInCacheRepository"
);

export namespace RefreshRoleInCacheRepository {
    export type Interface = IRefreshRoleInCacheRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}
