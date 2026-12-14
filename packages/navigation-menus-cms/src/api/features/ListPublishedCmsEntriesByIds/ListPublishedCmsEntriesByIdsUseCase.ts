import type { Result } from "@webiny/feature/api";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import type { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesByIdsRepository } from "./abstractions.js";
import { ListPublishedCmsEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { CmsEntriesByIdsRequest } from "./abstractions.js";

class ListPublishedCmsEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListPublishedCmsEntriesByIdsRepository.Interface) {}

    async execute(
        requests: CmsEntriesByIdsRequest[]
    ): Promise<Result<NavigationCmsEntry[], CmsNavigationEntriesError>> {
        return this.repository.execute(requests);
    }
}

export const ListPublishedCmsEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesByIdsUseCaseImpl,
    dependencies: [ListPublishedCmsEntriesByIdsRepository]
});
