import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { OAuthNotAuthenticatedError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { IdentityEmail } from "~/api/domain/IdentityEmail.js";
import { OAuthActor } from "~/api/domain/OAuthActor.js";
import { CoveredTenantsRepository } from "~/api/features/coveredTenants/abstractions.js";
import { GrantRepository } from "~/api/features/grants/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { VerifiedGrant } from "~/api/features/identity/abstractions.js";
import { GetCurrentSessionUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetCurrentSessionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private tenantScopes: TenantScopes.Interface,
        private verifiedGrant: VerifiedGrant.Interface,
        private coveredTenants: CoveredTenantsRepository.Interface
    ) {}

    async execute() {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new OAuthNotAuthenticatedError());
        }

        const current = this.tenantContext.getTenant();
        const tenant = { id: current.id, name: current.name };
        const session: UseCaseAbstraction.Session = {
            identity: {
                id: identity.id,
                displayName: identity.displayName,
                email: IdentityEmail.fromProfile(identity.profile.email)
            },
            tenant,
            tenants: [tenant],
            client: null,
            grant: null
        };

        const actor = OAuthActor.fromIdentity(identity);
        if (!actor) {
            return Result.ok(session);
        }

        session.client = { id: actor.clientId, name: actor.clientName };
        const grant = await this.loadGrant(actor.grantId);
        if (grant.isFail()) {
            return Result.fail(grant.error);
        }
        // The identity provider loaded this grant moments ago; gone now means it just ended.
        if (!grant.value) {
            return Result.ok(session);
        }

        session.grant = {
            id: grant.value.id,
            createdAt: new Date(grant.value.createdAt).toISOString(),
            expiresAt: new Date(grant.value.expiresAt).toISOString()
        };
        const covered = await this.coveredTenants.list(grant.value);
        if (covered.isFail()) {
            return Result.fail(covered.error);
        }
        session.tenants = covered.value.map(item => ({ id: item.id, name: item.name }));
        return Result.ok(session);
    }

    // The grant the identity provider checked for this request, or from storage if it didn't.
    private async loadGrant(grantId: string): Promise<Result<Grant | null, OAuthPersistenceError>> {
        const verified = this.verifiedGrant.get(grantId);
        if (verified) {
            return Result.ok(verified);
        }
        return inRootTenant(this.tenantScopes, root => {
            return root.resolve(GrantRepository).get(grantId);
        });
    }
}

export const GetCurrentSessionUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetCurrentSessionUseCaseImpl,
    dependencies: [
        IdentityContext,
        TenantContext,
        TenantScopes,
        VerifiedGrant,
        CoveredTenantsRepository
    ]
});
