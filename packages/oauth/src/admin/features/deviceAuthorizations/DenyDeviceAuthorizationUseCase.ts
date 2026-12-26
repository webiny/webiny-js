import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DenyDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeviceAuthorizationGateway } from "./abstractions.js";

class DenyDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: DeviceAuthorizationGateway.Interface) {}

    async execute(userCode: string): UseCaseAbstraction.Return {
        try {
            const decision = await this.gateway.deny(userCode);
            return Result.ok(decision);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DenyDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: DenyDeviceAuthorizationUseCaseImpl,
    dependencies: [DeviceAuthorizationGateway]
});
