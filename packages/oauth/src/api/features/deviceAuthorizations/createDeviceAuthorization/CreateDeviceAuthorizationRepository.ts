import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import { DeviceAuthorizationModelProvider } from "../shared/abstractions.js";
import { DeviceAuthorizationEntryMapper } from "../shared/DeviceAuthorizationEntryMapper.js";
import { CreateDeviceAuthorizationRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateDeviceAuthorizationRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: DeviceAuthorizationModelProvider.Interface
    ) {}

    async execute(
        authorization: DeviceAuthorization
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const result = await this.createEntry.execute(model.value, {
            id: authorization.deviceCodeHash,
            values: DeviceAuthorizationEntryMapper.toValues(authorization),
            expiresAt: new Date(authorization.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const CreateDeviceAuthorizationRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateDeviceAuthorizationRepositoryImpl,
    dependencies: [CreateEntryUseCase, DeviceAuthorizationModelProvider]
});
