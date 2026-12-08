import { Abstraction } from "@webiny/di";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/abstractions.js";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";

/** Permissions by identity id, then by tenant id: a user with different roles in each tenant. */
export interface TenantPermissionsHolder {
    byIdentity: Record<string, Record<string, SecurityPermission[]>>;
    // Every time a listed identity's permissions were loaded, and in which tenant.
    loads: { identity: string; tenant: string }[];
}

export const TestTenantPermissions = new Abstraction<TenantPermissionsHolder>(
    "TestTenantPermissions"
);

/*
 * Gives an identity listed in `TestTenantPermissions` the permissions set for the tenant the check
 * runs in, as its roles there would; no permissions in a tenant it has none set for. Anyone else is
 * left to the test authorizer.
 */
class TenantPermissionsAuthorizerImpl implements Authorizer.Interface {
    constructor(
        private permissions: TenantPermissionsHolder,
        private tenantContext: TenantContext.Interface,
        private decoratee: Authorizer.Interface
    ) {}

    async authorize(identity: Identity): Promise<SecurityPermission[] | null> {
        const byTenant = this.permissions.byIdentity[identity.id];
        if (!byTenant) {
            return this.decoratee.authorize(identity);
        }
        const tenant = this.tenantContext.getTenant();
        this.permissions.loads.push({ identity: identity.id, tenant: tenant.id });
        return byTenant[tenant.id] ?? [];
    }
}

export const TenantPermissionsAuthorizer = Authorizer.createDecorator({
    decorator: TenantPermissionsAuthorizerImpl,
    dependencies: [TestTenantPermissions, TenantContext]
});
