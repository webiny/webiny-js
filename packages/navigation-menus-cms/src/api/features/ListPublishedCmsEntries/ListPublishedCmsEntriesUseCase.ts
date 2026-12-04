import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import {
    ListPublishedCmsEntriesRepository,
    ListPublishedCmsEntriesUseCase as UseCaseAbstraction
} from "./abstractions.js";
import type { ListPublishedCmsEntriesInput } from "./abstractions.js";

class ListPublishedCmsEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListPublishedCmsEntriesRepository.Interface) {}

    async execute(
        input: ListPublishedCmsEntriesInput
    ): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>> {
        return this.repository.execute(input);
    }
}

export const ListPublishedCmsEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesUseCaseImpl,
    dependencies: [ListPublishedCmsEntriesRepository]
});
