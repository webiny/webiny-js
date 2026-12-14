import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { DeleteRefreshTokenRepository } from "./abstractions.js";
import { DeleteRefreshTokenUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteRefreshTokenUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(tokenHash: string): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(DeleteRefreshTokenRepository).execute(tokenHash);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, error));
        }
    }
}

export const DeleteRefreshTokenUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteRefreshTokenUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
