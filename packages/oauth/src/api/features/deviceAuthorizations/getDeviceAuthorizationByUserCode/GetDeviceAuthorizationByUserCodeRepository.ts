import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { DEVICE_AUTHORIZATION_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import { DeviceAuthorizationModelProvider } from "../shared/abstractions.js";
import { DeviceAuthorizationEntryMapper } from "../shared/DeviceAuthorizationEntryMapper.js";
import { GetDeviceAuthorizationByUserCodeRepository as RepositoryAbstraction } from "./abstractions.js";

/*
 * User codes are short, so an expired login could still hold one that a new login was given. The
 * newest live one wins; a few is plenty to find it.
 */
const USER_CODE_LIST_LIMIT = 10;

class GetDeviceAuthorizationByUserCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: DeviceAuthorizationModelProvider.Interface
    ) {}

    async execute(
        userCode: string
    ): Promise<Result<DeviceAuthorization | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.listLatestEntries.execute(model.value, {
            where: { values: { userCode } },
            limit: USER_CODE_LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(DEVICE_AUTHORIZATION_MODEL_ID, result.error)
            );
        }

        const now = Date.now();
        let found: DeviceAuthorization | null = null;
        for (const entry of result.value.entries) {
            const authorization = DeviceAuthorizationEntryMapper.toDeviceAuthorization(entry);
            if (authorization.hasExpired(now)) {
                continue;
            }
            if (!found || authorization.createdAt > found.createdAt) {
                found = authorization;
            }
        }
        return Result.ok(found);
    }
}

export const GetDeviceAuthorizationByUserCodeRepository =
    RepositoryAbstraction.createImplementation({
        implementation: GetDeviceAuthorizationByUserCodeRepositoryImpl,
        dependencies: [ListLatestEntriesUseCase, DeviceAuthorizationModelProvider]
    });
