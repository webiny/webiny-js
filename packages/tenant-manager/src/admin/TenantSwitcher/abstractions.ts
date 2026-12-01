import { createAbstraction } from "@webiny/feature/admin";
import type { Tenant } from "../../shared/Tenant.js";

export interface ITenantListGateway {
    /**
     * The enabled, installed tenants the identity may switch to, sorted by name: every tenant under
     * root for a root admin, the tenants they have a user record in for anyone else.
     */
    listTenants(search?: string): Promise<Tenant[]>;
}

export const TenantListGateway = createAbstraction<ITenantListGateway>("TenantListGateway");

export namespace TenantListGateway {
    export type Interface = ITenantListGateway;
}
