import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import { GetDeviceAuthorizationByDeviceCodeRepository } from "./abstractions.js";
import { GetDeviceAuthorizationByDeviceCodeUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetDeviceAuthorizationByDeviceCodeUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(
        deviceCodeHash: string
    ): Promise<Result<DeviceAuthorization | null, UseCaseAbstraction.Error>> {
        /*
         * In root's scope, where every OAuth record lives. The records carry no permissions of
         * their own: whoever may call this was decided by its caller.
         */
        try {
            return await this.identityContext.withoutAuthorization(() => {
                return this.tenantScopes.withRootTenant(root => {
                    return root
                        .resolve(GetDeviceAuthorizationByDeviceCodeRepository)
                        .execute(deviceCodeHash);
                });
            });
        } catch (error) {
            // Entering root's scope failed (its storage, its record).
            return Result.fail(OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, error));
        }
    }
}

export const GetDeviceAuthorizationByDeviceCodeUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetDeviceAuthorizationByDeviceCodeUseCaseImpl,
    dependencies: [IdentityContext, TenantScopes]
});
