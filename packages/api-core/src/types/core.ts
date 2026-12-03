import { Context as BaseContext } from "@webiny/api/types.js";
import type { SecurityStorageOperations } from "~/types/security.js";
import type { TenancyStorageOperations } from "~/types/tenancy.js";
import type { AdminUsersStorageOperations } from "~/types/users.js";
import { KeyValueStorageOperations } from "~/features/keyValueStore/index.js";
import type { ILicense } from "@webiny/wcp/types.js";

/**
 * The base handler context available to all api-core GraphQL resolvers and event handlers.
 * Services are accessed via `context.container.resolve(...)`, not via context properties.
 */
export type ApiCoreContext = BaseContext;

export type ApiCoreStorageOperations = {
    usersStorageOperations: AdminUsersStorageOperations;
    tenancyStorageOperations: TenancyStorageOperations;
    securityStorageOperations: SecurityStorageOperations;
    keyValueStorageOperations: KeyValueStorageOperations.Interface;
};

/**
 * Config for `ApiCoreFeature.register` — runtime options only (e.g. the WCP license). Storage
 * operations are no longer passed here; they are resolved from `ApiCoreStorageOperationsFactory`
 * inside the feature (registered by a storage adapter or `registerApiCoreStorageOperations`).
 */
export type ApiCoreConfig = {
    wcpLicense?: ILicense;
    /**
     * Registers into a tenant scope, nested in a request container that registered
     * `TenantNeutralRequestFeature`: the raw request values and the tenant cache are left to it, and
     * the scope gets its own tenant registry, on its storage or through root's scope. Off, the
     * feature registers all of it, and one container holds a whole request (tests).
     */
    tenantScope?: boolean;
};

export type { ApiCoreStorageOperationsBuilder } from "~/features/storageOperations/abstractions.js";
