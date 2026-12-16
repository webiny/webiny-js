import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { WbPage } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import { NavigationPageView } from "~/api/domain/NavigationPageView.js";
import { PageListWhereMapper } from "~/api/domain/PageListWhereMapper.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { SearchNavigationPagesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { SearchNavigationPagesQuery } from "./abstractions/index.js";

class SearchNavigationPagesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly listPages: ListPagesUseCase.Interface,
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface
    ) {}

    async execute(query: SearchNavigationPagesQuery): RepositoryAbstraction.Return {
        /*
         * Model fields at the root (`properties`), as Website Builder's `listPages` takes them: its
         * repository maps them with the CMS where mapper.
         */
        const pageWhere = PageListWhereMapper.map(undefined, query.language ?? undefined);
        const where: CmsEntryListWhere = pageWhere;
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
        const pages: WbPage[] = [...latest.value.pages];

        try {
            const model = await this.pageModelProvider.get();

            if (query.search !== null && pages.length < query.limit) {
                /*
                 * Pages whose published title matches: any identity finds the ids, the caller's
                 * identity then reads only the pages it may list. The limit applies before that
                 * access filter, so a search can return fewer pages than the limit.
                 */
                const publishedWhere = this.whereMapper.map({
                    fields: model.fields,
                    input: pageWhere
                });
                const search = query.search;
                const publishedSearch = await this.identityContext.withoutAuthorization(() => {
                    return this.listPublishedEntries.execute(model, {
                        where: publishedWhere,
                        search,
                        limit: query.limit
                    });
                });
                if (publishedSearch.isFail()) {
                    return Result.fail(new WbNavigationPagesError(publishedSearch.error));
                }

                const foundList = pages.map(page => page.entryId);
                const found = new Set(foundList);
                const publishedOnlyIds = publishedSearch.value.entries
                    .map(entry => entry.entryId)
                    .filter(entryId => !found.has(entryId));

                if (publishedOnlyIds.length > 0) {
                    const byIds = await this.listPages.execute({
                        where: { entryId_in: publishedOnlyIds },
                        sort: [],
                        limit: publishedOnlyIds.length,
                        after: null
                    });
                    if (byIds.isFail()) {
                        return Result.fail(byIds.error);
                    }
                    // Latest-title hits first, then the published-title hits in search order.
                    const byEntryId = new Map<string, WbPage>();
                    for (const page of byIds.value.pages) {
                        byEntryId.set(page.entryId, page);
                    }
                    for (const entryId of publishedOnlyIds) {
                        const page = byEntryId.get(entryId);
                        if (page) {
                            pages.push(page);
                        }
                    }
                }
            }

            const shown = pages.slice(0, query.limit);
            if (shown.length === 0) {
                return Result.ok([]);
            }

            const entryIds = shown.map(page => page.entryId);
            // Only the pages the caller may list: their published revisions, whoever published them.
            const published = await this.identityContext.withoutAuthorization(() => {
                return this.getPublishedEntriesByIds.execute(model, entryIds);
            });
            if (published.isFail()) {
                return Result.fail(new WbNavigationPagesError(published.error));
            }

            const views = NavigationPageView.list({
                latest: shown,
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

export const SearchNavigationPagesRepository = RepositoryAbstraction.createImplementation({
    implementation: SearchNavigationPagesRepositoryImpl,
    dependencies: [
        IdentityContext,
        PageModelProvider,
        ListPagesUseCase,
        GetPublishedEntriesByIdsUseCase,
        ListPublishedEntriesUseCase,
        CmsWhereMapper
    ]
});
