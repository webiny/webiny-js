import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadAuthorizationRequestRepository } from "./abstractions.js";
import { GetAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(id: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const pending = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(LoadAuthorizationRequestRepository).load(id);
        });
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { request, client } = pending.value;
        const tenants = await this.consentingUser.listTenants(user.value.identity.id);

        const details: UseCaseAbstraction.Details = {
            id: request.id,
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri,
            redirectHost: RedirectUri.from(request.redirectUri).host(),
            tenant: user.value.tenant,
            tenants,
            expiresAt: new Date(request.expiresAt).toISOString()
        };
        return Result.ok(details);
    }
}

export const GetAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes]
});
