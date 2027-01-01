import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StorageVisitResult } from "~/domain/tenancy/StorageVisitResult.js";
import type { TenantScope } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";
import type { TenantsNotListedError } from "./errors.js";

/* `scope` is on the storage, but its tenant can be any of `tenants`: use it for all of them. */
export type StorageVisit<T> = (scope: TenantScope.Interface, tenants: Tenant[]) => Promise<T>;

export interface ITenantStorageVisitorOptions {
    /* Whether to visit the storage with this id. All of them by default. */
    filter?: (storageId: string) => boolean;
    /*
     * For somebody who waits for the answer: visits the storages at the same time, and counts one that
     * takes longer than this as failed. Its visit isn't stopped, only no longer waited for.
     */
    answerWithinMs?: number;
}

export interface ITenantStorageVisitor {
    /*
     * Visits every storage with installed tenants once, one after another unless `answerWithinMs` is
     * set. `tenants` are the ones that run on it now, disabled ones included. A storage that fails
     * doesn't keep the others from being visited. The answers are in the order of the storages: the
     * default one first, then by id.
     */
    visit<T>(
        cb: StorageVisit<T>,
        options?: ITenantStorageVisitorOptions
    ): Promise<Result<StorageVisitResult<T>, TenantsNotListedError>>;
}

/* Asks every storage once about data that isn't looked up by tenant, such as one person's users. */
export const TenantStorageVisitor = createAbstraction<ITenantStorageVisitor>(
    "Tenancy/TenantStorageVisitor"
);

export namespace TenantStorageVisitor {
    export type Interface = ITenantStorageVisitor;
    export type Visit<T> = StorageVisit<T>;
    export type VisitResult<T> = StorageVisitResult<T>;
    export type Options = ITenantStorageVisitorOptions;
    export type Error = TenantsNotListedError;
}
