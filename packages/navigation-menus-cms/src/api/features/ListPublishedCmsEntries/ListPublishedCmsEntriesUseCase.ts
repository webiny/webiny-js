import type { Result } from "@webiny/feature/api";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesRepository } from "./abstractions/index.js";
import { ListPublishedCmsEntriesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { ListPublishedCmsEntriesInput } from "./abstractions/index.js";
import type { ListPublishedCmsEntriesOutput } from "./abstractions/index.js";

class ListPublishedCmsEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListPublishedCmsEntriesRepository.Interface) {}

    async execute(
        input: ListPublishedCmsEntriesInput
    ): Promise<Result<ListPublishedCmsEntriesOutput, CmsNavigationEntriesError>> {
        return this.repository.execute(input);
    }
}

export const ListPublishedCmsEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesUseCaseImpl,
    dependencies: [ListPublishedCmsEntriesRepository]
});
