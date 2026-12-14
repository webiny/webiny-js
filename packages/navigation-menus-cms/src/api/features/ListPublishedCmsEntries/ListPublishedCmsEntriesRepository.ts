import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListSort } from "@webiny/api-headless-cms/types/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { mapEntryListWhere } from "~/api/domain/mapEntryListWhere.js";
import { toNavigationCmsEntry } from "~/api/domain/toNavigationCmsEntry.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesRepository as RepositoryAbstraction } from "./abstractions.js";
import { type ListPublishedCmsEntriesInput } from "./abstractions.js";
import { type ListPublishedCmsEntriesOutput } from "./abstractions.js";

class ListPublishedCmsEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface
    ) {}

    async execute(
        input: ListPublishedCmsEntriesInput
    ): Promise<Result<ListPublishedCmsEntriesOutput, CmsNavigationEntriesError>> {
        if (!isNavigationModel(input.model)) {
            return Result.ok({ entries: [], totalCount: 0 });
        }

        try {
            const listWhere = mapEntryListWhere(input.model, input.where ?? {});
            const where = this.whereMapper.map({
                fields: input.model.fields,
                input: listWhere
            });
            const listSort = input.sort as CmsEntryListSort;
            const sort = this.sortMapper.map({
                fields: input.model.fields,
                input: listSort
            });

            const result = await this.identityContext.withoutAuthorization(() => {
                return this.listPublishedEntries.execute(input.model, {
                    where,
                    sort,
                    limit: input.limit
                });
            });
            if (result.isFail()) {
                return Result.fail(new CmsNavigationEntriesError(result.error));
            }

            return Result.ok({
                entries: result.value.entries.map(toNavigationCmsEntry),
                totalCount: result.value.meta.totalCount
            });
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            const failure = new CmsNavigationEntriesError(cause);
            return Result.fail(failure);
        }
    }
}

export const ListPublishedCmsEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesRepositoryImpl,
    dependencies: [IdentityContext, CmsWhereMapper, CmsSortMapper, ListPublishedEntriesUseCase]
});
