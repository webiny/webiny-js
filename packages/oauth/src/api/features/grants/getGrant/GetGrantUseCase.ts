import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { GetGrantRepository } from "./abstractions.js";
import { GetGrantUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetGrantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(id: string): Promise<Result<Grant | null, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(GetGrantRepository).execute(id);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, error));
        }
    }
}

export const GetGrantUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetGrantUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
