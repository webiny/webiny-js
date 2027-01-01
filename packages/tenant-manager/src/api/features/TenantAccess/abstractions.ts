import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import type { TenantNotChildError, TenantNotFoundError } from "../../domain/errors.js";
import type { Tenant } from "~/shared/Tenant.js";

type ManageError = NotAuthorizedError | TenantNotFoundError | TenantNotChildError;

/**
 * The tenants the current identity may list: every tenant under root, or
 * only the tenants the identity has a user record in.
 */
export type TenantListScope = { all: true } | { all: false; tenantIds: string[] };

/**
 * Authorization rules for tenant management. The current identity needs the Tenant Manager
 * permission in the current tenant, and manages every tenant below it, at any depth. Root is above
 * every tenant, so it manages them all.
 */
export interface ITenantAccess {
    /*
     * The current identity is signed in and has any permission in the current tenant. The tenant comes
     * from the caller-chosen `x-tenant` header, so being signed in isn't enough.
     */
    isInCurrentTenant(): Promise<boolean>;
    /** The current identity may create tenants (as children of the current tenant). */
    canCreate(): Promise<Result<void, NotAuthorizedError>>;
    /*
     * The current identity may move tenants between storages, and see which storages there are: only
     * with the Tenant Manager permission in root, and in a request to root.
     */
    canMoveTenants(): Promise<Result<void, NotAuthorizedError>>;
    /**
     * Which tenants the current identity may list. Every tenant under root needs the Tenant Manager
     * permission and a user record in the root tenant, wherever the request comes from. Anyone else
     * gets the tenants they have a user record in.
     */
    getListScope(): Promise<Result<TenantListScope, NotAuthorizedError>>;
    /** The current identity may manage the given (core) tenant: it's below the current tenant. */
    canManage(tenantId: string): Promise<Result<void, ManageError>>;
    /**
     * The current identity may manage the tenant of this Tenant Manager entry. Once installed, that's
     * `canManage`. Before, there's no core tenant yet: its parent must be the current tenant or a
     * tenant below it. A refused entry is reported as not found, like one that doesn't exist.
     */
    canManageEntry(entry: Tenant): Promise<Result<void, ManageError>>;
}

export const TenantAccess = createAbstraction<ITenantAccess>("TenantManager/TenantAccess");

export namespace TenantAccess {
    export type Interface = ITenantAccess;
    export type Error = ManageError;
    export type ListScope = TenantListScope;
}
