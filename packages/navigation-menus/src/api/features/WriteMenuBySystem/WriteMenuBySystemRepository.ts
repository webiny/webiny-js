import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions.js";
import { WriteMenuBySystemRepository as RepositoryAbstraction } from "./abstractions.js";
import {
    NavigationMenuChangedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID, ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationMenu, NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class WriteMenuBySystemRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly updateMenuRepository: UpdateMenuRepository.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<NavigationMenu, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const latestResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuValues>(
                    modelResult.value,
                    { id: input.menuId }
                );
            if (latestResult.isFail()) {
                if (latestResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(input.menuId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(latestResult.error));
            }
            const latest = latestResult.value;

            // Read, then write: the CMS has no conditional update, so this narrows the race window.
            if (
                input.content &&
                (latest.id !== input.content.base.revisionId ||
                    latest.savedOn !== input.content.base.savedOn)
            ) {
                return Result.fail(new NavigationMenuChangedError(input.menuId));
            }

            return await this.updateMenuRepository.execute({
                menuId: input.menuId,
                tree: input.content?.tree,
                systemStamp: input.systemStamp
            });
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const WriteMenuBySystemRepository = RepositoryAbstraction.createImplementation({
    implementation: WriteMenuBySystemRepositoryImpl,
    dependencies: [GetModelRepository, GetLatestRevisionByEntryIdRepository, UpdateMenuRepository]
});
