import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { ListPublishedPagesByEntryIdsRepository as RepositoryAbstraction } from "./abstractions.js";

class ListPublishedPagesByEntryIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsRepository.Interface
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

            return Result.ok(
                result.value.filter(entry => !entry.wbyDeleted).map(entry => this.toPage(entry))
            );
        } catch (error) {
            return Result.fail(new WbNavigationPagesError(error as Error));
        }
    }

    private toPage(entry: CmsEntry): NavigationPage {
        const properties = entry.values.properties ?? {};
        const page: NavigationPage = {
            entryId: entry.entryId,
            rootEntryId: properties.sourcePage ?? entry.entryId,
            title: properties.title
        };
        if (properties.path !== undefined) {
            page.path = properties.path;
        }
        if (properties.language !== undefined) {
            page.language = properties.language;
        }
        if (entry.lastPublishedOn) {
            page.lastPublishedOn = entry.lastPublishedOn;
        }
        return page;
    }
}

export const ListPublishedPagesByEntryIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedPagesByEntryIdsRepositoryImpl,
    dependencies: [IdentityContext, PageModelProvider, GetPublishedEntriesByIdsRepository]
});
