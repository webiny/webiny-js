import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { GetDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(userCode: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const pending = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(LoadPendingDeviceAuthorizationRepository).load(userCode);
        });
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { authorization, client } = pending.value;
        const tenants = await this.consentingUser.listTenants(user.value.identity.id);

        const details: UseCaseAbstraction.Details = {
            userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri,
            tenant: user.value.tenant,
            tenants,
            expiresAt: new Date(authorization.expiresAt).toISOString()
        };
        return Result.ok(details);
    }
}

export const GetDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetDeviceAuthorizationUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes]
});
