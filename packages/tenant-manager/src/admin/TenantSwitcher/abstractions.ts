import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Tenant } from "../../shared/Tenant.js";

export interface ITenantListGateway {
    /**
     * The enabled, installed tenants the identity may switch to, sorted by name: every tenant under
     * root for a root admin, the tenants they have a user record in for anyone else. With `limit`,
     * at most that many; the API caps it at 50, and lists a user's own tenants whole.
     */
    listTenants(search?: string, limit?: number): Promise<Tenant[]>;
}

export const TenantListGateway = createAbstraction<ITenantListGateway>("TenantListGateway");

export namespace TenantListGateway {
    export type Interface = ITenantListGateway;
    // Thrown, never returned: the tenant switcher's source rejects with it.
    export type Error = GatewayError;
    export type Return = Promise<Tenant[]>;
}
