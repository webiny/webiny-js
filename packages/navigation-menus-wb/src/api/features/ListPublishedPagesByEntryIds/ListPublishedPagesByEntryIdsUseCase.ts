import type { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import { ListPublishedPagesByEntryIdsRepository } from "./abstractions/index.js";
import { ListPublishedPagesByEntryIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListPublishedPagesByEntryIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListPublishedPagesByEntryIdsRepository.Interface) {}

    async execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>> {
        return this.repository.execute(entryIds);
    }
}

export const ListPublishedPagesByEntryIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublishedPagesByEntryIdsUseCaseImpl,
    dependencies: [ListPublishedPagesByEntryIdsRepository]
});
