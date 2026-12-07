import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";
import { AuthorizationRequestRepository } from "~/api/features/authorizationRequests/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadAuthorizationRequestRepository } from "./abstractions.js";
import { DenyAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class DenyAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(id: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        return inRootTenant(this.tenantScopes, async root => {
            const pending = await root.resolve(LoadAuthorizationRequestRepository).load(id);
            if (pending.isFail()) {
                return Result.fail(pending.error);
            }

            const { request } = pending.value;
            const deleted = await root.resolve(AuthorizationRequestRepository).delete(request.id);
            if (deleted.isFail()) {
                return Result.fail(deleted.error);
            }

            // RFC 6749 §4.1.2.1.
            const redirectUrl = RedirectUri.from(request.redirectUri).withParams({
                error: "access_denied",
                error_description: "The login was denied in Admin.",
                state: request.state,
                iss: request.issuer
            });
            return Result.ok({ redirectUrl });
        });
    }
}

export const DenyAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: DenyAuthorizationRequestUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes]
});
