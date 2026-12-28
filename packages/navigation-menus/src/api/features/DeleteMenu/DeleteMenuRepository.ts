import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { DeleteEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { DeleteMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class DeleteMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly deleteEntryRepository: DeleteEntryRepository.Interface
    ) {}

    async execute(menuId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuValues>(
                    modelResult.value,
                    { id: menuId }
                );
            if (entryResult.isFail()) {
                // Already deleted: deleting is idempotent so a half-done menu delete can be retried.
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.ok();
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            const deleteResult = await this.deleteEntryRepository.execute(
                modelResult.value,
                entryResult.value
            );
            if (deleteResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(deleteResult.error));
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const DeleteMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteMenuRepositoryImpl,
    dependencies: [GetModelRepository, GetLatestRevisionByEntryIdRepository, DeleteEntryRepository]
});
