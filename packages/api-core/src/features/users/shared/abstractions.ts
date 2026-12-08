import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { AdminUser } from "~/types/users.js";
import type { GetUserAcrossTenantsInput } from "./types.js";
import type { GetUserInput } from "./types.js";
import type { ListUserRecordsInput } from "./types.js";
import type { ListUsersInput } from "./types.js";
import { UserNotFoundError } from "./errors.js";
import { UserStorageError } from "./errors.js";

// Repository error interface
export interface IAdminUsersRepositoryErrors {
    base: UserNotFoundError | UserStorageError;
}

export type RepositoryError = IAdminUsersRepositoryErrors[keyof IAdminUsersRepositoryErrors];

// Repository interface
export interface IAdminUsersRepository {
    get(params: GetUserInput): Promise<Result<AdminUser, RepositoryError>>;
    list(params: ListUsersInput): Promise<Result<AdminUser[], RepositoryError>>;
    getUserAcrossTenants(
        params: GetUserAcrossTenantsInput
    ): Promise<Result<AdminUser[], RepositoryError>>;
    /** Every tenant's record of the user, through the user→tenant index. */
    listUserRecords(params: ListUserRecordsInput): Promise<Result<AdminUser[], RepositoryError>>;
    create(user: AdminUser): Promise<Result<AdminUser, RepositoryError>>;
    update(user: AdminUser): Promise<Result<AdminUser, RepositoryError>>;
    delete(user: AdminUser): Promise<Result<void, RepositoryError>>;
    clearCache(keys: Array<{ tenant: string; id: string }>): void;
}

/** Persist and retrieve admin users. */
export const AdminUsersRepository =
    createAbstraction<IAdminUsersRepository>("AdminUsersRepository");

// Namespace exports
export namespace AdminUsersRepository {
    export type Interface = IAdminUsersRepository;
    export type Error = RepositoryError;
}
