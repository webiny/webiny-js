import { Result } from "@webiny/feature/api";
import { createCacheKey } from "@webiny/utils";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { NavigationSettingsTransformer } from "~/api/features/Transformers/NavigationSettingsTransformer/abstractions.js";
import { GetNavigationSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsStorageValues } from "~/api/domain/NavigationSettings.js";

class GetNavigationSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly transformer: NavigationSettingsTransformer.Interface
    ) {}

    async execute(): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_SETTINGS_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationSettingsStorageValues>(
                    model,
                    { id: `${createCacheKey(model.modelId)}#0001` }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.ok({ global: {}, languages: {} });
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            return Result.ok(this.transformer.fromStorage(entryResult.value));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const GetNavigationSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetNavigationSettingsRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        NavigationSettingsTransformer
    ]
});
