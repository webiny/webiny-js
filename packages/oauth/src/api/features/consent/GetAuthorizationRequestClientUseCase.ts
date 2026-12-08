import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { LoadAuthorizationRequestRepository } from "./abstractions.js";
import { GetAuthorizationRequestClientUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetAuthorizationRequestClientUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private tenantScopes: TenantScopes.Interface) {}

    async execute(id: string) {
        const pending = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(LoadAuthorizationRequestRepository).load(id);
        });
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { client } = pending.value;
        const details: UseCaseAbstraction.Details = {
            clientId: client.id,
            clientName: client.name,
            clientRegistration: client.registration,
            clientLogoUri: client.logoUri,
            clientUri: client.clientUri
        };
        return Result.ok(details);
    }
}

export const GetAuthorizationRequestClientUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetAuthorizationRequestClientUseCaseImpl,
    dependencies: [TenantScopes]
});
