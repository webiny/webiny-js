import type { Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListNavigationModelsRepository } from "./abstractions/index.js";
import { ListNavigationModelsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListNavigationModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListNavigationModelsRepository.Interface) {}

    async execute(): Promise<Result<CmsModel[], CmsNavigationEntriesError>> {
        return this.repository.execute();
    }
}

export const ListNavigationModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNavigationModelsUseCaseImpl,
    dependencies: [ListNavigationModelsRepository]
});
