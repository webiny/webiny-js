import { Result } from "@webiny/feature/api";
import { UserCode } from "~/api/domain/UserCode.js";
import { UpdateDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/updateDeviceAuthorization/index.js";
import { ConsentingUser, LoadPendingDeviceAuthorizationRepository } from "./abstractions.js";
import { DenyDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";

class DenyDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private consentingUser: ConsentingUser.Interface,
        private loadPending: LoadPendingDeviceAuthorizationRepository.Interface,
        private updateAuthorization: UpdateDeviceAuthorizationUseCase.Interface
    ) {}

    async execute(userCode: string) {
        const user = await this.consentingUser.get();
        if (user.isFail()) {
            return Result.fail(user.error);
        }

        const pending = await this.loadPending.load(userCode);
        if (pending.isFail()) {
            return Result.fail(pending.error);
        }

        const { authorization } = pending.value;
        // Kept until the device polls, so it learns it was denied rather than timing out.
        const updated = await this.updateAuthorization.execute(authorization.deviceCodeHash, {
            status: "denied"
        });
        if (updated.isFail()) {
            return Result.fail(updated.error);
        }

        const decision: UseCaseAbstraction.Decision = {
            userCode: UserCode.fromStored(authorization.userCode).toDisplay(),
            status: "denied"
        };
        return Result.ok(decision);
    }
}

export const DenyDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: DenyDeviceAuthorizationUseCaseImpl,
    dependencies: [
        ConsentingUser,
        LoadPendingDeviceAuthorizationRepository,
        UpdateDeviceAuthorizationUseCase
    ]
});
