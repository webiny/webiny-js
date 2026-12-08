import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { Grant } from "~/api/domain/Grant.js";
import { GrantTenants } from "~/api/domain/GrantTenants.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import type { AuthorizationCode } from "~/api/domain/types.js";
import { AuthorizationCodeRepository } from "~/api/features/authorizationCodes/abstractions.js";
import { AuthorizationRequestRepository } from "~/api/features/authorizationRequests/abstractions.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadAuthorizationRequestRepository } from "./abstractions.js";
import { SaveGrantRepository } from "./abstractions.js";
import { ApproveAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async execute(id: string, tenantIds: string[]) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const tenants = GrantTenants.create(tenantIds);
        if (tenants.isFail()) {
            return Result.fail(tenants.error);
        }

        const access = await this.consentingUser.assertCanGrant(user.value, tenants.value);
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        return inRootTenant(this.tenantScopes, async root => {
            const pending = await root.resolve(LoadAuthorizationRequestRepository).load(id);
            if (pending.isFail()) {
                return Result.fail(pending.error);
            }

            const { request, client } = pending.value;
            const now = Date.now();

            const grant = Grant.create({
                client,
                tenants: tenants.value,
                identity: user.value.identity,
                scope: request.scope,
                resource: request.resource,
                now,
                lifetime: this.config.lifetimes.grant
            });
            const savedGrant = await root.resolve(SaveGrantRepository).save(grant, client);
            if (savedGrant.isFail()) {
                return Result.fail(savedGrant.error);
            }

            const code = OpaqueToken.generate();
            const record: AuthorizationCode = {
                codeHash: code.hash(),
                grantId: grant.id,
                clientId: client.id,
                redirectUri: request.redirectUri,
                codeChallenge: request.codeChallenge,
                codeChallengeMethod: request.codeChallengeMethod,
                createdAt: now,
                expiresAt: now + this.config.lifetimes.authorizationCode * 1000,
                usedAt: null
            };
            const savedCode = await root.resolve(AuthorizationCodeRepository).create(record);
            if (savedCode.isFail()) {
                return Result.fail(savedCode.error);
            }

            // Answered: the same request can't be approved again.
            const deleted = await root.resolve(AuthorizationRequestRepository).delete(request.id);
            if (deleted.isFail()) {
                return Result.fail(deleted.error);
            }

            const redirectUrl = RedirectUri.from(request.redirectUri).withParams({
                code: code.toString(),
                state: request.state,
                iss: request.issuer
            });
            return Result.ok({ redirectUrl });
        });
    }
}

export const ApproveAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveAuthorizationRequestUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes, OAuthConfig]
});
