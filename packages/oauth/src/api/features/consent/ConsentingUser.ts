import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { NoTenantAccessError } from "~/api/domain/errors.js";
import type { GrantTenants } from "~/api/domain/GrantTenants.js";
import { TenantPermissions } from "~/api/domain/TenantPermissions.js";
import { OAuthClientNotAllowedError, OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import { IdentityEmail } from "~/api/domain/IdentityEmail.js";
import { OAuthActor } from "~/api/domain/OAuthActor.js";
import type { OAuthIdentitySnapshot } from "~/api/domain/types.js";
import { ConsentingUser as Abstraction } from "./abstractions.js";
import type { ConsentTenant, ConsentingUserValue } from "./abstractions.js";

class ConsentingUserImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private resolveIdentityTenants: ResolveIdentityTenantsUseCase.Interface
    ) {}

    async get() {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous() || !identity.isAdmin()) {
            return Result.fail(new OAuthNotAuthenticatedError());
        }
        if (OAuthActor.fromIdentity(identity)) {
            return Result.fail(new OAuthClientNotAllowedError());
        }

        const snapshot: OAuthIdentitySnapshot = {
            id: identity.id,
            type: identity.type,
            displayName: identity.displayName,
            email: IdentityEmail.fromProfile(identity.profile.email)
        };

        const tenant = this.tenantContext.getTenant();
        return Result.ok({ identity: snapshot, tenant: { id: tenant.id, name: tenant.name } });
    }

    async listTenants(user: ConsentingUserValue): Promise<ConsentTenant[]> {
        const resolved = await this.resolveIdentityTenants.execute(user.identity.id);
        const others = resolved.isOk() ? resolved.value : [];
        const tenants = others.map(tenant => ({ id: tenant.id, name: tenant.name }));

        /*
         * The tenant Admin is in counts when the user can do something there, user record or not:
         * an identity from an IdP's claims may have no record anywhere.
         */
        const current = user.tenant;
        const listed = tenants.some(tenant => tenant.id === current.id);
        if (listed) {
            return tenants;
        }
        const permissions = await this.identityContext.listPermissions();
        if (!TenantPermissions.of(permissions).allowAnything()) {
            return tenants;
        }
        return [current, ...tenants];
    }

    async assertCanGrant(user: ConsentingUserValue, tenants: GrantTenants) {
        const offered = await this.listTenants(user);
        const offeredIds = offered.map(tenant => tenant.id);
        const [outside] = tenants.outside(offeredIds);
        if (outside) {
            return Result.fail(new NoTenantAccessError(outside));
        }
        return Result.ok();
    }
}

export const ConsentingUser = Abstraction.createImplementation({
    implementation: ConsentingUserImpl,
    dependencies: [IdentityContext, TenantContext, ResolveIdentityTenantsUseCase]
});
