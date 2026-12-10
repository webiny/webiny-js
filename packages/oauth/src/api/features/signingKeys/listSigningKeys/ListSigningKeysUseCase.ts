import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";
import { ListSigningKeysRepository } from "./abstractions.js";
import { ListSigningKeysUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListSigningKeysUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(): Promise<Result<SigningKey[], UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root.resolve(ListSigningKeysRepository).execute();
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(SIGNING_KEY_MODEL_ID, error));
        }
    }
}

export const ListSigningKeysUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListSigningKeysUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
