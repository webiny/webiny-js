import { Result } from "@webiny/feature/api";
import { createCacheKey } from "@webiny/utils";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { NavigationSettingsTransformer } from "~/api/features/Transformers/NavigationSettingsTransformer/abstractions.js";
import { UpdateNavigationSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsStorageValues } from "~/api/domain/NavigationSettings.js";

class UpdateNavigationSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly transformer: NavigationSettingsTransformer.Interface
    ) {}

    async execute(
        settings: NavigationSettings
    ): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_SETTINGS_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;
            const singletonId = createCacheKey(model.modelId);
            const values = this.transformer.toStorage(settings);

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationSettingsStorageValues>(
                    model,
                    { id: `${singletonId}#0001` }
                );

            if (entryResult.isFail()) {
                if (entryResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
                }

                const { entry } =
                    await this.createEntryDataFactory.create<NavigationSettingsStorageValues>(
                        model,
                        { id: singletonId, values }
                    );
                const createResult = await this.createEntryRepository.execute(model, entry);
                if (createResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
                }
                return Result.ok(this.transformer.fromStorage(entry));
            }

            const dataResult =
                await this.updateEntryDataFactory.create<NavigationSettingsStorageValues>(
                    model,
                    { values },
                    entryResult.value
                );
            if (dataResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
            }
            const { entry } = dataResult.value;

            const updateResult = await this.updateEntryRepository.execute(model, entry);
            if (updateResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(updateResult.error));
            }
            return Result.ok(this.transformer.fromStorage(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const UpdateNavigationSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        NavigationSettingsTransformer
    ]
});
