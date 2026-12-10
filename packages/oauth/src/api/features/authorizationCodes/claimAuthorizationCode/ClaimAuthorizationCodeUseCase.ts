import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCodeRedemption } from "~/api/domain/types.js";
import { ClaimAuthorizationCodeRepository } from "./abstractions.js";
import { ClaimAuthorizationCodeUseCase as UseCaseAbstraction } from "./abstractions.js";

class ClaimAuthorizationCodeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        codeHash: string,
        redemption: AuthorizationCodeRedemption
    ): Promise<Result<boolean, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root
                        .resolve(ClaimAuthorizationCodeRepository)
                        .execute(codeHash, redemption);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, error));
        }
    }
}

export const ClaimAuthorizationCodeUseCase = UseCaseAbstraction.createImplementation({
    implementation: ClaimAuthorizationCodeUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
