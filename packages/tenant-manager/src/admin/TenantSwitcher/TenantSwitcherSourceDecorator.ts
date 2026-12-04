import { TenantSwitcherSource } from "@webiny/app-admin/features/tenantSwitcher/index.js";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/index.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { ROOT_TENANT_ID } from "@webiny/app-admin/features/tenancy/rootTenant.js";
import { CurrentTenantRepository } from "../CurrentTenant/abstractions.js";
import { TenantListGateway } from "./abstractions.js";
import { isRootAdmin } from "./isRootAdmin.js";

const ROOT_TENANT: TenantSwitcherSource.Tenant = { id: ROOT_TENANT_ID, name: "Root", logo: null };

/**
 * Adds what Tenant Manager knows to the tenant switcher:
 * - tenant logos, for every user (the identity's tenant list has none);
 * - for root admins, every tenant, Root first, with search.
 *
 * For root admins the list replaces the default one rather than adding to it: a root admin's own
 * tenant list is Root, which this list already starts with.
 */
class TenantSwitcherSourceDecoratorImpl implements TenantSwitcherSource.Interface {
    // The logos of a regular user's own tenants, by tenant id. Loaded once.
    private logos: Promise<Map<string, string | null>> | undefined;

    constructor(
        private identityContext: IdentityContext.Interface,
        private featureFlags: FeatureFlagsService.Interface,
        private currentTenantRepository: CurrentTenantRepository.Interface,
        private gateway: TenantListGateway.Interface,
        private decoratee: TenantSwitcherSource.Interface
    ) {}

    async getCurrentTenant(): Promise<TenantSwitcherSource.Tenant> {
        const current = await this.decoratee.getCurrentTenant();
        const tenant = this.currentTenantRepository.getTenant();

        if (!tenant || tenant.id !== current.id) {
            return current;
        }

        return { ...current, logo: tenant.values.logo ?? null };
    }

    async listTenants(search?: string, limit?: number): Promise<TenantSwitcherSource.Tenant[]> {
        if (!this.isRootAdmin()) {
            // The identity's tenants come without logos. The current tenant's is already loaded and
            // the freshest, so it wins over the listed one.
            const [current, tenants, logos] = await Promise.all([
                this.getCurrentTenant(),
                this.decoratee.listTenants(search, limit),
                this.loadLogos()
            ]);
            return tenants.map(tenant => {
                if (tenant.id === current.id) {
                    return current;
                }
                return { ...tenant, logo: logos.get(tenant.id) ?? tenant.logo };
            });
        }

        const term = search?.trim().toLowerCase();
        const tenants = await this.gateway.listTenants(term, limit);

        const result: TenantSwitcherSource.Tenant[] = [];
        if (!term || ROOT_TENANT.name.toLowerCase().includes(term)) {
            result.push(ROOT_TENANT);
        }
        for (const tenant of tenants) {
            result.push({
                id: tenant.id,
                name: tenant.values.name,
                logo: tenant.values.logo ?? null
            });
        }

        // Root comes on top of what the API listed, so the list can be one over the limit.
        return result.slice(0, limit);
    }

    canSwitch(): boolean {
        return this.isRootAdmin() || this.decoratee.canSwitch();
    }

    canSearch(): boolean {
        return this.isRootAdmin() || this.decoratee.canSearch();
    }

    private loadLogos(): Promise<Map<string, string | null>> {
        if (!this.logos) {
            this.logos = this.gateway
                .listTenants()
                .then(
                    tenants =>
                        new Map(tenants.map(tenant => [tenant.id, tenant.values.logo ?? null]))
                )
                .catch(() => {
                    // The tenants still show, with initials. The next list tries again.
                    this.logos = undefined;
                    return new Map();
                });
        }

        return this.logos;
    }

    private isRootAdmin(): boolean {
        const identity = this.identityContext.getIdentity();
        const flags = this.featureFlags.getFlags();
        const canUseMultiTenancy = flags.isEnabled("multiTenancy");
        return isRootAdmin(identity, canUseMultiTenancy);
    }
}

export const TenantSwitcherSourceDecorator = TenantSwitcherSource.createDecorator({
    decorator: TenantSwitcherSourceDecoratorImpl,
    dependencies: [IdentityContext, FeatureFlagsService, CurrentTenantRepository, TenantListGateway]
});
