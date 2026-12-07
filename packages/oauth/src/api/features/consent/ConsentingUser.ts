import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { NoTenantAccessError } from "~/api/domain/errors.js";
import { OAuthClientNotAllowedError, OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import { IdentityEmail } from "~/api/domain/IdentityEmail.js";
import { OAuthActor } from "~/api/domain/OAuthActor.js";
import type { OAuthIdentitySnapshot } from "~/api/domain/types.js";
import { ConsentingUser as Abstraction } from "./abstractions.js";
import type { ConsentTenant } from "./abstractions.js";

// Added to every permission list when advanced access control is on; it grants nothing by itself.
const AACL_MARKER = "aacl";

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

    async listTenants(identityId: string): Promise<ConsentTenant[]> {
        const result = await this.resolveIdentityTenants.execute(identityId);
        if (result.isFail()) {
            return [];
        }
        return result.value.map(tenant => ({ id: tenant.id, name: tenant.name }));
    }

    async assertHasAccess(tenant: ConsentTenant) {
        const permissions = await this.identityContext.listPermissions();
        const grantsSomething = permissions.some(permission => {
            return permission.name !== AACL_MARKER;
        });
        if (!grantsSomething) {
            return Result.fail(new NoTenantAccessError(tenant.id));
        }
        return Result.ok();
    }
}

export const ConsentingUser = Abstraction.createImplementation({
    implementation: ConsentingUserImpl,
    dependencies: [IdentityContext, TenantContext, ResolveIdentityTenantsUseCase]
});
