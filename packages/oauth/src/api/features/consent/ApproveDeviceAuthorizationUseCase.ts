import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { Grant } from "~/api/domain/Grant.js";
import { GrantTenants } from "~/api/domain/GrantTenants.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { OAuthConfig } from "~/api/features/config/abstractions.js";
import { DeviceAuthorizationRepository } from "~/api/features/deviceAuthorizations/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { SaveGrantRepository } from "./abstractions.js";
import { ApproveDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface,
        private config: OAuthConfig.Interface
    ) {}

    async execute(userCode: string, tenantIds: string[]) {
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
            const pending = await root
                .resolve(LoadPendingDeviceAuthorizationRepository)
                .load(userCode);
            if (pending.isFail()) {
                return Result.fail(pending.error);
            }

            const { authorization, client } = pending.value;
            const grant = Grant.create({
                client,
                tenants: tenants.value,
                identity: user.value.identity,
                scope: authorization.scope,
                resource: authorization.resource,
                now: Date.now(),
                lifetime: this.config.lifetimes.grant
            });
            const savedGrant = await root.resolve(SaveGrantRepository).save(grant, client);
            if (savedGrant.isFail()) {
                return Result.fail(savedGrant.error);
            }

            const updated = await root
                .resolve(DeviceAuthorizationRepository)
                .update(authorization.deviceCodeHash, {
                    status: "approved",
                    grantId: grant.id
                });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }

            const decision: UseCaseAbstraction.Decision = {
                userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
                status: "approved"
            };
            return Result.ok(decision);
        });
    }
}

export const ApproveDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveDeviceAuthorizationUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes, OAuthConfig]
});
