import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionsByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/index.js";
import { DeleteEntryRevisionRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { DeleteMenuRevisionRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";

class DeleteMenuRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionsRepository: GetRevisionsByEntryIdRepository.Interface,
        private readonly deleteRevisionRepository: DeleteEntryRevisionRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async listRevisions(
        menuId: string
    ): Promise<Result<StoredNavigationMenu[], RepositoryAbstraction.Error>> {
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

            const menus = revisionsResult.value.map(entry => this.transformer.toStoredMenu(entry));

            return Result.ok(menus);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async delete(
        input: RepositoryAbstraction.Input
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            const revisionsResult = await this.getRevisionsRepository.execute<NavigationMenuValues>(
                model,
                input.menuId
            );
            if (revisionsResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(revisionsResult.error));
            }

            const entry = revisionsResult.value.find(item => item.id === input.revisionId);
            if (!entry) {
                return Result.fail(new NavigationMenuNotFoundError(input.revisionId));
            }

            // The CMS repository does not pick the new latest revision, the caller does.
            let latestEntry = null;
            if (input.latestRevisionId) {
                latestEntry = revisionsResult.value.find(
                    item => item.id === input.latestRevisionId
                );
                if (!latestEntry) {
                    return Result.fail(new NavigationMenuNotFoundError(input.latestRevisionId));
                }
            }

            const deleteResult = await this.deleteRevisionRepository.execute({
                model,
                entry,
                latestEntry
            });
            if (deleteResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(deleteResult.error));
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const DeleteMenuRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteMenuRevisionRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetRevisionsByEntryIdRepository,
        DeleteEntryRevisionRepository,
        NavigationMenuTransformer
    ]
});
