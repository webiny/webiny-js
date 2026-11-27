import type { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import type { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";

export interface IApiRequestRegistrationOptions {
    /**
     * The storage to register, as a tenant scope on it would: an extra storage's backend (the SQL
     * schema setup binds it to its own connection). Default: the default storage's.
     */
    backend?: TenantStorageBackend.Interface;
}

export interface IApiRequestRegistration {
    /**
     * Registers what a request has into `container`, exactly as the transport does for every request
     * (its `child` step) and the tenant scope on the storage: the storage (the default storage's
     * backend unless `options.backend` names another), the API's features with the transport's
     * adapters, and the project's extensions.
     */
    register(container: Container, options?: IApiRequestRegistrationOptions): Promise<void>;
}

/**
 * The transport's request registration, in the root container. Lets work that runs outside any
 * request build a container a request would have: the SQL schema setup builds one on its own
 * connection, so it sets up the tables of exactly the storages and modules the API runs.
 */
export const ApiRequestRegistration = createAbstraction<IApiRequestRegistration>(
    "Core/ApiRequestRegistration"
);

export namespace ApiRequestRegistration {
    export type Interface = IApiRequestRegistration;
    export type Options = IApiRequestRegistrationOptions;
}
