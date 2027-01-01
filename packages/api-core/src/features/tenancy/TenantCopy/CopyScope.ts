import type { TenantScope } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { Tenant } from "~/types/tenancy.js";

/* The tenant on one of the copy's two storages, whichever one it runs on. */
export class CopyScope {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly tenant: Tenant,
        public readonly storage: string
    ) {}

    public get tenantId(): string {
        return this.tenant.id;
    }

    /*
     * Enters the scope for `cb` only: a service of one scope can't be used while another one runs, so
     * the two sides of a copy, and whoever started it, take turns.
     */
    public run<T>(cb: (scope: TenantScope.Interface) => Promise<T>): Promise<T> {
        // A disabled tenant can be moved too.
        const options = { storage: this.storage, allowDisabled: true };
        return this.tenantScopes.withTenant(this.tenant, cb, options);
    }
}
