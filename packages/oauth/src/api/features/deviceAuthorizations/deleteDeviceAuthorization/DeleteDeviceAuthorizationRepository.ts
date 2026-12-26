import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { DeviceAuthorizationModelProvider } from "../shared/abstractions.js";
import { DeleteDeviceAuthorizationRepository as RepositoryAbstraction } from "./abstractions.js";

class DeleteDeviceAuthorizationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deleteEntry: DeleteEntryUseCase.Interface,
        private modelProvider: DeviceAuthorizationModelProvider.Interface
    ) {}

    async execute(deviceCodeHash: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.deleteEntry.execute(model.value, deviceCodeHash, {
            permanently: true
        });
        // Already gone is what the caller wanted.
        if (result.isFail() && result.error.code !== "Cms/Entry/NotFound") {
            return Result.fail(
                OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const DeleteDeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteDeviceAuthorizationRepositoryImpl,
    dependencies: [DeleteEntryUseCase, DeviceAuthorizationModelProvider]
});
