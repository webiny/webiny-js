import type { TenantScope } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";

/* The tenant on one of the copy's two storages, whichever one it runs on. */
export class CopyScope {
    private readonly tenant: Tenant;

    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        tenant: Tenant,
        public readonly storage: string
    ) {
        // A disabled tenant has no scope, but it can be moved. Its record isn't written.
        this.tenant = { ...tenant, status: "enabled" };
    }

    public get tenantId(): string {
        return this.tenant.id;
    }

    /*
     * Enters the scope for `cb` only: a service of one scope can't be used while another one runs, so
     * the two sides of a copy, and whoever started it, take turns.
     */
    public run<T>(cb: (scope: TenantScope.Interface) => Promise<T>): Promise<T> {
        return this.tenantScopes.withTenant(this.tenant, cb, { storage: this.storage });
    }
}
