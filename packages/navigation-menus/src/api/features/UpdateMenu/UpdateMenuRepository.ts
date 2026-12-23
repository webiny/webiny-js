import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetEntriesByIds/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CreateEntryRevisionFromRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { CreateEntryRevisionFromDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { createIdentifier } from "@webiny/utils";
import { parseIdentifier } from "@webiny/utils";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { UpdateMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";

class UpdateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getEntriesByIdsRepository: GetEntriesByIdsRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly createRevisionDataFactory: CreateEntryRevisionFromDataFactory.Interface,
        private readonly createRevisionRepository: CreateEntryRevisionFromRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<StoredNavigationMenu, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            let latest: CmsEntry<NavigationMenuValues>;
            if (input.base) {
                // The latest-revision read is cached for the request: it misses other writers.
                const { revisionId, savedOn } = input.base;
                const { id, version } = parseIdentifier(revisionId);
                const nextRevisionId = createIdentifier({ id, version: (version ?? 0) + 1 });
                const entriesResult =
                    await this.getEntriesByIdsRepository.execute<NavigationMenuValues>(model, [
                        revisionId,
                        nextRevisionId
                    ]);
                if (entriesResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(entriesResult.error));
                }
                const base = entriesResult.value.find(entry => entry.id === revisionId);
                const next = entriesResult.value.find(entry => entry.id === nextRevisionId);
                const stored = next ?? base;
                if (!stored) {
                    return Result.fail(new NavigationMenuChangedError(input.menuId, null));
                }
                if (stored.id !== revisionId || stored.savedOn !== savedOn) {
                    const menu = this.transformer.toStoredMenu(stored);
                    return Result.fail(
                        new NavigationMenuChangedError(input.menuId, {
                            latestRevisionId: menu.id,
                            savedOn: menu.savedOn,
                            systemStamp: menu.systemStamp,
                            savedBy: menu.savedBy.displayName
                        })
                    );
                }
                latest = stored;
            } else {
                const latestResult =
                    await this.getLatestRevisionRepository.execute<NavigationMenuValues>(model, {
                        id: input.menuId
                    });
                if (latestResult.isFail()) {
                    if (latestResult.error.code === ENTRY_NOT_FOUND_CODE) {
                        return Result.fail(new NavigationMenuNotFoundError(input.menuId));
                    }
                    return Result.fail(NavigationMenuPersistenceError.from(latestResult.error));
                }
                latest = latestResult.value;
            }

            // Editor saves carry no systemStamp: the stored one survives untouched through the merge.
            const storageInput: NavigationMenuStorageInput = {
                title: input.title,
                nodes: input.nodes,
                settings: input.settings,
                systemStamp: input.systemStamp
            };

            if (!latest.locked && latest.status === "draft") {
                const values = this.transformer.toStorage(storageInput);
                const dataResult = await this.updateEntryDataFactory.create<NavigationMenuValues>(
                    model,
                    { values },
                    latest
                );
                if (dataResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
                }
                const { entry } = dataResult.value;

                const updateResult = await this.updateEntryRepository.execute(model, entry);
                if (updateResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(updateResult.error));
                }
                return Result.ok(this.transformer.toStoredMenu(entry));
            }

            const values = this.transformer.toUpdateValues(storageInput, latest.values);
            const dataResult = await this.createRevisionDataFactory.create<NavigationMenuValues>(
                latest.id,
                model,
                { values },
                latest
            );
            if (dataResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
            }
            const { entry } = dataResult.value;

            const createResult = await this.createRevisionRepository.execute(model, entry);
            if (createResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
            }
            return Result.ok(this.transformer.toStoredMenu(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const UpdateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateMenuRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetEntriesByIdsRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        CreateEntryRevisionFromDataFactory,
        CreateEntryRevisionFromRepository,
        NavigationMenuTransformer
    ]
});
