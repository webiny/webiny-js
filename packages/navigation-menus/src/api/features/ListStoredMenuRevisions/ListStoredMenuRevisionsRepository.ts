import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionsByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { ListStoredMenuRevisionsRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class ListStoredMenuRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionsRepository: GetRevisionsByEntryIdRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const revisionsResult = await this.getRevisionsRepository.execute<NavigationMenuValues>(
                modelResult.value,
                menuId
            );
            if (revisionsResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(revisionsResult.error));
            }

            const revisions = revisionsResult.value
                .map(entry => this.transformer.toStoredMenu(entry))
                .sort((a, b) => b.version - a.version);
            return Result.ok(revisions);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const ListStoredMenuRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListStoredMenuRevisionsRepositoryImpl,
    dependencies: [GetModelRepository, GetRevisionsByEntryIdRepository, NavigationMenuTransformer]
});
