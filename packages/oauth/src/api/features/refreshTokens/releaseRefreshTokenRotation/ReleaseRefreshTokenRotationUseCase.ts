import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";
import { ReleaseRefreshTokenRotationRepository } from "./abstractions.js";
import { ReleaseRefreshTokenRotationUseCase as UseCaseAbstraction } from "./abstractions.js";

class ReleaseRefreshTokenRotationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root
                        .resolve(ReleaseRefreshTokenRotationRepository)
                        .execute(tokenHash, rotation);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, error));
        }
    }
}

export const ReleaseRefreshTokenRotationUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReleaseRefreshTokenRotationUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
