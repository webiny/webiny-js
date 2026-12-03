import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionsByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/index.js";
import { DeleteEntryRevisionRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { DeleteMenuRevisionRepository as RepositoryAbstraction } from "./abstractions.js";
import {
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuPublishedRevisionDeleteError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class DeleteMenuRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionsRepository: GetRevisionsByEntryIdRepository.Interface,
        private readonly deleteRevisionRepository: DeleteEntryRevisionRepository.Interface
    ) {}

    async execute(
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
            const revisions = revisionsResult.value;

            const entry = revisions.find(item => item.id === input.revisionId);
            if (!entry) {
                return Result.fail(new NavigationMenuNotFoundError(input.revisionId));
            }
            if (entry.status === "published") {
                return Result.fail(
                    new NavigationMenuPublishedRevisionDeleteError(input.revisionId)
                );
            }
            if (revisions.length === 1) {
                return Result.fail(new NavigationMenuValidationError("Delete the menu instead."));
            }

            // The CMS repository does not pick the new latest revision. Same rule as the CMS
            // use case: only when the deleted revision is the latest one, the highest remaining
            // version takes over; otherwise `null`.
            const highestVersion = Math.max(...revisions.map(item => item.version));
            let latestEntry = null;
            if (entry.version === highestVersion) {
                const remaining = revisions.filter(item => item.id !== entry.id);
                const highestRemaining = Math.max(...remaining.map(item => item.version));
                latestEntry = remaining.find(item => item.version === highestRemaining) ?? null;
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
        DeleteEntryRevisionRepository
    ]
});
