import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { ApproveDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeviceAuthorizationGateway } from "./abstractions.js";

class ApproveDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: DeviceAuthorizationGateway.Interface) {}

    async execute(userCode: string, tenants: string[]): UseCaseAbstraction.Return {
        try {
            const decision = await this.gateway.approve(userCode, tenants);
            return Result.ok(decision);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ApproveDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveDeviceAuthorizationUseCaseImpl,
    dependencies: [DeviceAuthorizationGateway]
});
