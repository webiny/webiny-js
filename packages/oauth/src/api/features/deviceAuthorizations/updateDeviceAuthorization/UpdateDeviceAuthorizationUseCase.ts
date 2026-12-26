import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { UpdateDeviceAuthorizationRepository } from "./abstractions.js";
import type { DeviceAuthorizationChanges } from "./abstractions.js";
import { UpdateDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class UpdateDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        deviceCodeHash: string,
        changes: DeviceAuthorizationChanges
    ): Promise<Result<void, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root
                        .resolve(UpdateDeviceAuthorizationRepository)
                        .execute(deviceCodeHash, changes);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, error));
        }
    }
}

export const UpdateDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateDeviceAuthorizationUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
