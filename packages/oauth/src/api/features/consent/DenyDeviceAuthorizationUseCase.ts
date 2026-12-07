import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { UserCode } from "~/api/domain/UserCode.js";
import { DeviceAuthorizationRepository } from "~/api/features/deviceAuthorizations/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { DenyDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class DenyDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(userCode: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        return inRootTenant(this.tenantScopes, async root => {
            const pending = await root
                .resolve(LoadPendingDeviceAuthorizationRepository)
                .load(userCode);
            if (pending.isFail()) {
                return Result.fail(pending.error);
            }

            const { authorization } = pending.value;
            // Kept until the device polls, so it learns it was denied rather than timing out.
            const updated = await root
                .resolve(DeviceAuthorizationRepository)
                .update(authorization.deviceCodeHash, { status: "denied" });
            if (updated.isFail()) {
                return Result.fail(updated.error);
            }

            const decision: UseCaseAbstraction.Decision = {
                userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
                status: "denied"
            };
            return Result.ok(decision);
        });
    }
}

export const DenyDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: DenyDeviceAuthorizationUseCaseImpl,
    dependencies: [ConsentingUser, TenantScopes]
});
