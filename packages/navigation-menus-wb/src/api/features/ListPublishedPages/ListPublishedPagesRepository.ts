import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CmsSortMapper, CmsWhereMapper } from "@webiny/api-headless-cms";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { mapPageListSort } from "~/api/domain/mapPageListSort.js";
import { mapPageListWhere } from "~/api/domain/mapPageListWhere.js";
import { toNavigationPage } from "~/api/domain/toNavigationPage.js";
import {
    ListPublishedPagesRepository as RepositoryAbstraction,
    type ListPublishedPagesInput
} from "./abstractions.js";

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
    ): Promise<Result<NavigationPage[], WbNavigationPagesError>> {
        try {
            const model = await this.pageModelProvider.get();
            const where = this.whereMapper.map({
                fields: model.fields,
                input: mapPageListWhere(input.where, input.language)
            });
            const sort = this.sortMapper.map({
                fields: model.fields,
                input: mapPageListSort(input.sort)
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

            return Result.ok(result.value.entries.map(toNavigationPage));
        } catch (error) {
            return Result.fail(new WbNavigationPagesError(error as Error));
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
