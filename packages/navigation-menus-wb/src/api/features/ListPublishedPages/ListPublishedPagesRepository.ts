import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { NavigationPageMapper } from "~/api/domain/NavigationPageMapper.js";
import { PageListSortMapper } from "~/api/domain/PageListSortMapper.js";
import { PageListWhereMapper } from "~/api/domain/PageListWhereMapper.js";
import { ListPublishedPagesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { ListPublishedPagesInput } from "./abstractions/index.js";
import type { ListPublishedPagesOutput } from "./abstractions/index.js";

class ListPublishedPagesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface
    ) {}

    async execute(
        input: ListPublishedPagesInput
    ): Promise<Result<ListPublishedPagesOutput, WbNavigationPagesError>> {
        try {
            const model = await this.pageModelProvider.get();
            const whereInput = PageListWhereMapper.map(input.where, input.language);
            const where = this.whereMapper.map({
                fields: model.fields,
                input: whereInput
            });
            const sortInput = PageListSortMapper.map(input.sort);
            const sort = this.sortMapper.map({
                fields: model.fields,
                input: sortInput
            });

            const result = await this.identityContext.withoutAuthorization(() => {
                return this.listPublishedEntries.execute(model, {
                    where,
                    sort,
                    limit: input.limit
                });
            });
            if (result.isFail()) {
                return Result.fail(new WbNavigationPagesError(result.error));
            }

            return Result.ok({
                pages: result.value.entries.map(entry => NavigationPageMapper.fromCmsEntry(entry)),
                totalCount: result.value.meta.totalCount
            });
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            return Result.fail(new WbNavigationPagesError(cause));
        }
    }
}

export const ListPublishedPagesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedPagesRepositoryImpl,
    dependencies: [
        IdentityContext,
        PageModelProvider,
        CmsWhereMapper,
        CmsSortMapper,
        ListPublishedEntriesUseCase
    ]
});
