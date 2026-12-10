import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { DeviceAuthorizationModelProvider } from "../shared/abstractions.js";
import type { DeviceAuthorizationChanges } from "./abstractions.js";
import { UpdateDeviceAuthorizationRepository as RepositoryAbstraction } from "./abstractions.js";

class UpdateDeviceAuthorizationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: DeviceAuthorizationModelProvider.Interface
    ) {}

    async execute(
        deviceCodeHash: string,
        changes: DeviceAuthorizationChanges
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.updateEntry.execute(model.value, `${deviceCodeHash}#0001`, {
            values: changes
        });
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const UpdateDeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateDeviceAuthorizationRepositoryImpl,
    dependencies: [UpdateEntryUseCase, DeviceAuthorizationModelProvider]
});
