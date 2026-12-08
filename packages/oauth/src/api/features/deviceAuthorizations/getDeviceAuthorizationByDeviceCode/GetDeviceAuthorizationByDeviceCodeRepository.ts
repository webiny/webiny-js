import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import { DeviceAuthorizationModelProvider } from "../shared/abstractions.js";
import { DeviceAuthorizationEntryMapper } from "../shared/DeviceAuthorizationEntryMapper.js";
import { GetDeviceAuthorizationByDeviceCodeRepository as RepositoryAbstraction } from "./abstractions.js";

class GetDeviceAuthorizationByDeviceCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: DeviceAuthorizationModelProvider.Interface
    ) {}

    async execute(
        deviceCodeHash: string
    ): Promise<Result<DeviceAuthorization | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${deviceCodeHash}#0001`);
        if (result.isFail()) {
            // Finished logins are deleted: missing is an ordinary answer for a polling device.
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(
                OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, result.error)
            );
        }

        // Storage may not have deleted an expired login yet.
        const authorization = DeviceAuthorizationEntryMapper.toDeviceAuthorization(result.value);
        if (authorization.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(authorization);
    }
}

export const GetDeviceAuthorizationByDeviceCodeRepository =
    RepositoryAbstraction.createImplementation({
        implementation: GetDeviceAuthorizationByDeviceCodeRepositoryImpl,
        dependencies: [GetEntryByIdUseCase, DeviceAuthorizationModelProvider]
    });
