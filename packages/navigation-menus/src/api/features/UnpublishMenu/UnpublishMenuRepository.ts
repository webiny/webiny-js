import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetRevisionByIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetRevisionById/index.js";
import { UnpublishEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { CreateUnpublishEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { UnpublishMenuRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";

class UnpublishMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getRevisionRepository: GetRevisionByIdRepository.Interface,
        private readonly unpublishDataFactory: CreateUnpublishEntryDataFactory.Interface,
        private readonly unpublishRepository: UnpublishEntryRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<StoredNavigationMenu, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            const revisionResult = await this.getRevisionRepository.execute<NavigationMenuValues>(
                model,
                input.revisionId
            );
            if (revisionResult.isFail()) {
                if (revisionResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(input.revisionId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(revisionResult.error));
            }

            const dataResult = await this.unpublishDataFactory.create<NavigationMenuValues>(
                model,
                revisionResult.value
            );
            if (dataResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
            }
            const { entry } = dataResult.value;

            const unpublishResult = await this.unpublishRepository.execute(model, entry);
            if (unpublishResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(unpublishResult.error));
            }
            return Result.ok(this.transformer.toStoredMenu(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const UnpublishMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: UnpublishMenuRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetRevisionByIdRepository,
        CreateUnpublishEntryDataFactory,
        UnpublishEntryRepository,
        NavigationMenuTransformer
    ]
});
