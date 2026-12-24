import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetRevisionByIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { GetPublishedRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedRevisionByEntryId/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { GetMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { MenuEditTokenFactory } from "~/api/domain/MenuEditTokenFactory.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class GetMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getRevisionByIdRepository: GetRevisionByIdRepository.Interface,
        private readonly getPublishedRevisionRepository: GetPublishedRevisionByEntryIdRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<RepositoryAbstraction.Output, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;
            const { menuId } = input;
            const revision = input.revision ?? "latest";

            const publishedResult =
                await this.getPublishedRevisionRepository.execute<NavigationMenuValues>(
                    model,
                    menuId
                );
            if (publishedResult.isFail()) {
                if (publishedResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(NavigationMenuPersistenceError.from(publishedResult.error));
                }
            }
            const published = publishedResult.isOk() ? publishedResult.value : null;

            const latestResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuValues>(model, {
                    id: menuId
                });
            if (latestResult.isFail()) {
                if (latestResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(menuId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(latestResult.error));
            }
            const latest = latestResult.value;

            let entry: CmsEntry<NavigationMenuValues>;

            if (revision === "published") {
                if (!published) {
                    return Result.fail(new NavigationMenuNotFoundError(menuId));
                }
                entry = published;
            } else if (revision === "latest" || revision === latest.id) {
                entry = latest;
            } else {
                const revisionResult =
                    await this.getRevisionByIdRepository.execute<NavigationMenuValues>(
                        model,
                        revision
                    );
                if (revisionResult.isFail()) {
                    if (revisionResult.error.code === ENTRY_NOT_FOUND_CODE) {
                        return Result.fail(new NavigationMenuNotFoundError(menuId));
                    }
                    return Result.fail(NavigationMenuPersistenceError.from(revisionResult.error));
                }
                if (revisionResult.value.entryId !== menuId) {
                    return Result.fail(new NavigationMenuNotFoundError(menuId));
                }
                entry = revisionResult.value;
            }

            const publishedRevisionId = published ? published.id : null;

            const latestMenu = this.transformer.toStoredMenu(latest);

            return Result.ok({
                menu: this.transformer.toStoredMenu(entry),
                publishedRevisionId,
                token: MenuEditTokenFactory.create(latestMenu, publishedRevisionId),
                latestSavedBy: latestMenu.savedBy
            });
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const GetMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: GetMenuRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetRevisionByIdRepository,
        GetPublishedRevisionByEntryIdRepository,
        NavigationMenuTransformer
    ]
});
