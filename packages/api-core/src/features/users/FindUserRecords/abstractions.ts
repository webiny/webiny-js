import { createAbstraction } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import type { StorageVisitResult } from "~/domain/tenancy/StorageVisitResult.js";
import type { UserTenants } from "~/domain/users/UserTenants.js";
import type { UserStorageError } from "~/features/users/shared/errors.js";
import type { AdminUser } from "~/features/users/shared/types.js";
import { AdminUsersRepository } from "~/features/users/shared/abstractions.js";

type FindUserRecordsError = AdminUsersRepository.Error;

export interface IFindUserRecordsUseCase {
    /**
     * Find the user's records in every tenant (disabled tenants included), on every storage. It asks
     * the storages and not root's map (`UserTenantsRepository`), so its answer can be trusted by
     * anything that acts on "the user has no other tenant": deleting the sign-in account, changing
     * its password. It fails when a storage can't answer. What it finds is added to the map.
     */
    execute(id: string): Promise<Result<AdminUser[], FindUserRecordsError>>;
}

/** Find every tenant's record of one user. */
export const FindUserRecordsUseCase =
    createAbstraction<IFindUserRecordsUseCase>("FindUserRecordsUseCase");

export namespace FindUserRecordsUseCase {
    export type Interface = IFindUserRecordsUseCase;
    export type Error = FindUserRecordsError;
    export type Return = Promise<Result<AdminUser[], FindUserRecordsError>>;
}

/* Each storage answers with the user's records on it. The user can have more wherever it has errors. */
type StoredUserRecordsResult = Promise<Result<StorageVisitResult<AdminUser[]>, UserStorageError>>;

/* Each storage is asked once, for the tenants that run on it. Its answer is added to root's map. */
export interface IUserRecordsReader {
    /* From every storage, whatever root's map says and however long one takes. */
    readAll(id: string): StoredUserRecordsResult;
    /*
     * Only from the storages that don't count as asked for the user yet, which `known` tells. All of
     * them count from the first time that none of them failed. One that doesn't answer within a few
     * seconds counts as failed: somebody signs in and waits for it.
     */
    readRemaining(id: string, known: UserTenants): StoredUserRecordsResult;
}

/*
 * One user's records on the storages. A record that a moved tenant left on its old storage isn't one of
 * them.
 */
export const UserRecordsReader = createAbstraction<IUserRecordsReader>("Users/UserRecordsReader");

export namespace UserRecordsReader {
    export type Interface = IUserRecordsReader;
    export type Return = StoredUserRecordsResult;
}
