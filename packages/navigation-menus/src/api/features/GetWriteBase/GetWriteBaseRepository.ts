import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetEntriesByIds/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { createIdentifier } from "@webiny/utils";
import { parseIdentifier } from "@webiny/utils";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { GetWriteBaseRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuChangedError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { MenuWriteBase } from "~/api/domain/MenuWriteBase.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class GetWriteBaseRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getEntriesByIdsRepository: GetEntriesByIdsRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        base: MenuWriteBase
    ): Promise<Result<CmsEntry<NavigationMenuValues>, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            // The latest-revision read is cached for the request: it misses other writers.
            const { id: menuId, version } = parseIdentifier(base.revisionId);
            const nextRevisionId = createIdentifier({ id: menuId, version: (version ?? 0) + 1 });
            const entriesResult =
                await this.getEntriesByIdsRepository.execute<NavigationMenuValues>(
                    modelResult.value,
                    [base.revisionId, nextRevisionId]
                );
            if (entriesResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(entriesResult.error));
            }
            const entries = entriesResult.value;
            const next = entries.find(entry => entry.id === nextRevisionId);
            const stored = next ?? entries.find(entry => entry.id === base.revisionId);
            if (!stored) {
                return Result.fail(new NavigationMenuChangedError(menuId, null));
            }
            if (stored.id !== base.revisionId || stored.savedOn !== base.savedOn) {
                const menu = this.transformer.toStoredMenu(stored);
                return Result.fail(
                    new NavigationMenuChangedError(menuId, {
                        savedOn: menu.savedOn,
                        systemStamp: menu.systemStamp,
                        savedBy: menu.savedBy.displayName
                    })
                );
            }
            return Result.ok(stored);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const GetWriteBaseRepository = RepositoryAbstraction.createImplementation({
    implementation: GetWriteBaseRepositoryImpl,
    dependencies: [GetModelRepository, GetEntriesByIdsRepository, NavigationMenuTransformer]
});
