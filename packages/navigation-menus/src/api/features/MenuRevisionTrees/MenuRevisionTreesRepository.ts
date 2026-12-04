import { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionsByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionsByEntryId/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { MenuRevisionTreesRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { menuTreeHash } from "~/api/domain/menuTreeHash.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class MenuRevisionTreesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionsRepository: GetRevisionsByEntryIdRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async findByTreeHashes(
        menuId: string,
        hashes: string[]
    ): Promise<Result<Map<string, NavigationMenuNode[]>, NavigationMenuPersistenceError>> {
        const found = new Map<string, NavigationMenuNode[]>();
        const wanted = new Set(hashes);
        if (wanted.size === 0) {
            return Result.ok(found);
        }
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

            // Newest first: the most recent revision with a hash is the one the copy synced from.
            const revisions = revisionsResult.value
                .map(entry => this.transformer.fromStorage(entry))
                .sort((a, b) => b.version - a.version);
            for (const revision of revisions) {
                const tree = toSourceTree(revision.tree);
                const hash = menuTreeHash(tree);
                if (wanted.has(hash) && !found.has(hash)) {
                    found.set(hash, tree);
                    if (found.size === wanted.size) {
                        break;
                    }
                }
            }
            return Result.ok(found);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const MenuRevisionTreesRepository = RepositoryAbstraction.createImplementation({
    implementation: MenuRevisionTreesRepositoryImpl,
    dependencies: [GetModelRepository, GetRevisionsByEntryIdRepository, NavigationMenuTransformer]
});
