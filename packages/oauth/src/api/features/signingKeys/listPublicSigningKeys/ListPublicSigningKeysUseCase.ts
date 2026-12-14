import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import { ListPublicSigningKeysRepository } from "./abstractions.js";
import { ListPublicSigningKeysUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListPublicSigningKeysUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(): Promise<Result<PublicSigningJwk[], UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(ListPublicSigningKeysRepository).execute();
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(SIGNING_KEY_MODEL_ID, error));
        }
    }
}

export const ListPublicSigningKeysUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublicSigningKeysUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
