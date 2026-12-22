import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionsByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { ListMenuRevisionsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { MenuRevisionRecord } from "./abstractions/index.js";

class ListMenuRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionsRepository: GetRevisionsByEntryIdRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<MenuRevisionRecord[], RepositoryAbstraction.Error>> {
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
            if (revisionsResult.value.length === 0) {
                return Result.fail(new NavigationMenuNotFoundError(menuId));
            }

            const items = revisionsResult.value
                .map(entry => this.transformer.toStoredMenu(entry))
                .map((menu): MenuRevisionRecord => ({
                    id: menu.id,
                    version: menu.version,
                    status: menu.status,
                    savedOn: menu.savedOn,
                    savedBy: menu.savedBy
                }))
                .sort((a, b) => b.version - a.version);

            return Result.ok(items);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const ListMenuRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListMenuRevisionsRepositoryImpl,
    dependencies: [GetModelRepository, GetRevisionsByEntryIdRepository, NavigationMenuTransformer]
});
