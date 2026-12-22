import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { ListPublishedMenusRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class ListPublishedMenusRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getPublishedEntriesByIdsRepository: GetPublishedEntriesByIdsRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        menuIds: string[]
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>> {
        try {
            if (menuIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entriesResult =
                await this.getPublishedEntriesByIdsRepository.execute<NavigationMenuValues>(
                    modelResult.value,
                    menuIds
                );
            if (entriesResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(entriesResult.error));
            }

            return Result.ok(
                entriesResult.value
                    .filter(entry => !entry.wbyDeleted)
                    .map(entry => this.transformer.toStoredMenu(entry))
            );
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const ListPublishedMenusRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedMenusRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetPublishedEntriesByIdsRepository,
        NavigationMenuTransformer
    ]
});
