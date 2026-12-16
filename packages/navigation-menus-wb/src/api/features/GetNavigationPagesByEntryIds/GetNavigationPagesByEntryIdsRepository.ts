import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationPageView } from "~/api/domain/NavigationPageView.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { GetNavigationPagesByEntryIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { GetNavigationPagesByEntryIdsQuery } from "./abstractions/index.js";

class GetNavigationPagesByEntryIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly listPages: ListPagesUseCase.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface
    ) {}

    async execute(query: GetNavigationPagesByEntryIdsQuery): RepositoryAbstraction.Return {
        // The caller's identity: Website Builder page read, own records and folder access apply.
        const latest = await this.listPages.execute({
            where: { entryId_in: query.entryIds },
            sort: [],
            limit: query.entryIds.length,
            after: null
        });
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const pages = latest.value.pages;
        if (pages.length === 0) {
            return Result.ok([]);
        }

        try {
            const model = await this.pageModelProvider.get();
            const entryIds = pages.map(page => page.entryId);
            // Only the pages the caller may list: their published revisions, whoever published them.
            const published = await this.identityContext.withoutAuthorization(() => {
                return this.getPublishedEntriesByIds.execute(model, entryIds);
            });
            if (published.isFail()) {
                return Result.fail(new WbNavigationPagesError(published.error));
            }

            const views = NavigationPageView.list({
                latest: pages,
                published: published.value,
                language: query.language
            });

            return Result.ok(views);
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            return Result.fail(new WbNavigationPagesError(cause));
        }
    }
}

export const GetNavigationPagesByEntryIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetNavigationPagesByEntryIdsRepositoryImpl,
    dependencies: [
        IdentityContext,
        PageModelProvider,
        ListPagesUseCase,
        GetPublishedEntriesByIdsUseCase
    ]
});
