import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { UpdateGrantRepository } from "./abstractions.js";
import type { GrantChanges } from "./abstractions.js";
import { UpdateGrantUseCase as UseCaseAbstraction } from "./abstractions.js";

class UpdateGrantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        id: string,
        changes: GrantChanges
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(UpdateGrantRepository).execute(id, changes);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, error));
        }
    }
}

export const UpdateGrantUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateGrantUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
