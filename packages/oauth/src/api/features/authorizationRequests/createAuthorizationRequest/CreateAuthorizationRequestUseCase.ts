import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import { CreateAuthorizationRequestRepository } from "./abstractions.js";
import { CreateAuthorizationRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

class CreateAuthorizationRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(request: AuthorizationRequest): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(CreateAuthorizationRequestRepository).execute(request);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(AUTHORIZATION_REQUEST_MODEL_ID, error));
        }
    }
}

export const CreateAuthorizationRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateAuthorizationRequestUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
