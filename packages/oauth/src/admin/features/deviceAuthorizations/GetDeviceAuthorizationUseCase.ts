import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DeviceAuthorization } from "~/admin/domain/DeviceAuthorization.js";
import { DeviceAuthorizationNotFoundError } from "~/admin/domain/errors.js";
import type { DeviceAuthorizationDto } from "~/admin/domain/types.js";
import { GetDeviceAuthorizationUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeviceAuthorizationGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class GetDeviceAuthorizationUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: DeviceAuthorizationGateway.Interface) {}

    async execute(userCode: string): UseCaseAbstraction.Return {
        let dto: DeviceAuthorizationDto | null;
        try {
            dto = await this.gateway.get(userCode);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!dto) {
            return Result.fail(new DeviceAuthorizationNotFoundError(userCode));
        }
        return Result.ok(DeviceAuthorization.fromDto(dto));
    }
}

export const GetDeviceAuthorizationUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetDeviceAuthorizationUseCaseImpl,
    dependencies: [DeviceAuthorizationGateway]
});
