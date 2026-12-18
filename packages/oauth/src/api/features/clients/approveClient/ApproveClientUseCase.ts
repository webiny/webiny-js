import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ApproveClientRepository } from "./abstractions.js";
import { ApproveClientUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveClientUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(client: OAuthClient): Promise<Result<void, UseCaseAbstraction.Error>> {
        // Approved before, or never lapsing: nothing to store.
        if (!client.awaitsApproval()) {
            return Result.ok();
        }

        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(ApproveClientRepository).execute(client);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(CLIENT_MODEL_ID, error));
        }
    }
}

export const ApproveClientUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveClientUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
