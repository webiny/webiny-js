import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationPageView } from "~/api/domain/NavigationPageView.js";
import { mapPageListWhere } from "~/api/domain/mapPageListWhere.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import {
    SearchNavigationPagesRepository as RepositoryAbstraction,
    type SearchNavigationPagesQuery
} from "./abstractions.js";

class SearchNavigationPagesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly listPages: ListPagesUseCase.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface
    ) {}

    async execute(query: SearchNavigationPagesQuery): RepositoryAbstraction.Return {
        // Model fields at the root (`properties`), as Website Builder's `listPages` takes them: its
        // repository maps them with the CMS where mapper.
        const pageWhere = mapPageListWhere(undefined, query.language ?? undefined);
        const where = pageWhere as CmsEntryListWhere;
        const params: ListPagesUseCase.Params = {
            where,
            sort: [],
            limit: query.limit,
            after: null
        };
        if (query.search !== null) {
            params.search = query.search;
        }

        // The caller's identity: Website Builder page read, own records and folder access apply.
        const latest = await this.listPages.execute(params);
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

            return Result.ok(
                NavigationPageView.list({
                    latest: pages,
                    published: published.value,
                    language: query.language
                })
            );
        } catch (error) {
            return Result.fail(new WbNavigationPagesError(error as Error));
        }
    }
}

export const SearchNavigationPagesRepository = RepositoryAbstraction.createImplementation({
    implementation: SearchNavigationPagesRepositoryImpl,
    dependencies: [
        IdentityContext,
        PageModelProvider,
        ListPagesUseCase,
        GetPublishedEntriesByIdsUseCase
    ]
});
