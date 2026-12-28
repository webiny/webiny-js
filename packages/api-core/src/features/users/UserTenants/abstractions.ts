import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { UserTenants } from "~/domain/users/UserTenants.js";
import type { UserStorageError } from "~/features/users/shared/errors.js";

export interface IAddFoundTenantsParams {
    userId: string;
    /* The user's tenants on a storage. */
    tenantIds: string[];
    /* What the map had before: only what it doesn't have is written. */
    known: UserTenants;
}

export interface IMarkAskedParams {
    userId: string;
    storageIds: readonly string[];
    /* What the map had before: only what it doesn't have is written. */
    known: UserTenants;
}

export interface IUserTenantsRepository {
    get(userId: string): Promise<Result<UserTenants, UserStorageError>>;
    add(userId: string, tenantId: string): Promise<Result<void, UserStorageError>>;
    remove(userId: string, tenantId: string): Promise<Result<void, UserStorageError>>;
    /*
     * Adds the tenants that a storage answered with. A tenant that the user was removed from since the
     * storage answered isn't added again.
     */
    addFound(params: IAddFoundTenantsParams): Promise<Result<void, UserStorageError>>;
    /*
     * Notes that the storages were asked, so they aren't asked again. Only once no storage is left that
     * couldn't answer, and all found tenants are added: a tenant can move between storages.
     */
    markAsked(params: IMarkAskedParams): Promise<Result<void, UserStorageError>>;
}

/*
 * Root's map of which tenants each user is in, whatever storage a tenant runs on. It holds ids only:
 * the user records stay on the tenants' own storages. `AdminUsersRepository` keeps it up to date.
 */
export const UserTenantsRepository = createAbstraction<IUserTenantsRepository>(
    "Users/UserTenantsRepository"
);

export namespace UserTenantsRepository {
    export type Interface = IUserTenantsRepository;
    export type FoundTenants = IAddFoundTenantsParams;
    export type AskedStorages = IMarkAskedParams;
    export type Error = UserStorageError;
}
