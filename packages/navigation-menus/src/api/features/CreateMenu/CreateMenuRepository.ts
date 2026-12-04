import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { CreateMenuRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenu, NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

class CreateMenuRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<NavigationMenu, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const { entry } = await this.createEntryDataFactory.create<NavigationMenuValues>(
                modelResult.value,
                {
                    id: input.id,
                    values: this.transformer.toStorage({
                        title: input.title,
                        language: input.language,
                        tree: input.tree,
                        settings: input.settings
                    }) as NavigationMenuValues
                }
            );

            const createResult = await this.createEntryRepository.execute(modelResult.value, entry);
            if (createResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
            }

            return Result.ok(this.transformer.fromStorage(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const CreateMenuRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateMenuRepositoryImpl,
    dependencies: [
        GetModelRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        NavigationMenuTransformer
    ]
});
