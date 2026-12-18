import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { ListGrantsRepository } from "./abstractions.js";
import type { GrantListFilter } from "./abstractions.js";
import { ListGrantsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListGrantsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(filter: GrantListFilter): Promise<Result<Grant[], UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(ListGrantsRepository).execute(filter);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, error));
        }
    }
}

export const ListGrantsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListGrantsUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
