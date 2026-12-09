import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { DeleteAuthorizationRequestRepository } from "./abstractions.js";
import { DeleteAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(id: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(DeleteAuthorizationRequestRepository).execute(id);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(AUTHORIZATION_REQUEST_MODEL_ID, error));
        }
    }
}

export const DeleteAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteAuthorizationRequestUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
