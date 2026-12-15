import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import { NavigationPageMapper } from "~/api/domain/NavigationPageMapper.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { ListPublishedPagesByEntryIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";

class ListPublishedPagesByEntryIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface
    ) {}

    async execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>> {
        if (entryIds.length === 0) {
            return Result.ok([]);
        }

        try {
            const model = await this.pageModelProvider.get();
            const result = await this.identityContext.withoutAuthorization(() => {
                return this.getPublishedEntriesByIds.execute(model, entryIds);
            });
            if (result.isFail()) {
                return Result.fail(new WbNavigationPagesError(result.error));
            }

            return Result.ok(result.value.map(entry => NavigationPageMapper.fromCmsEntry(entry)));
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            return Result.fail(new WbNavigationPagesError(cause));
        }
    }
}

export const ListPublishedPagesByEntryIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedPagesByEntryIdsRepositoryImpl,
    dependencies: [IdentityContext, PageModelProvider, GetPublishedEntriesByIdsUseCase]
});
