import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { CreateGrantRepository } from "./abstractions.js";
import { CreateGrantUseCase as UseCaseAbstraction } from "./abstractions.js";

class CreateGrantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(grant: Grant): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(CreateGrantRepository).execute(grant);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, error));
        }
    }
}

export const CreateGrantUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateGrantUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
