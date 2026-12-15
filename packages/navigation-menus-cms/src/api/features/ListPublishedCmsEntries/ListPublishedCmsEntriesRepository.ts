import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListSort } from "@webiny/api-headless-cms/types/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { EntryListWhereMapper } from "~/api/domain/EntryListWhereMapper.js";
import { NavigationCmsEntryMapper } from "~/api/domain/NavigationCmsEntryMapper.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { ListPublishedCmsEntriesRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { ListPublishedCmsEntriesInput } from "./abstractions/index.js";
import type { ListPublishedCmsEntriesOutput } from "./abstractions/index.js";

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
        if (!NavigationModel.isEligible(input.model)) {
            return Result.ok({ entries: [], totalCount: 0 });
        }

        try {
            const listWhere = EntryListWhereMapper.map(input.model, input.where ?? {});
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
                entries: result.value.entries.map(entry =>
                    NavigationCmsEntryMapper.fromCmsEntry(entry)
                ),
                totalCount: result.value.meta.totalCount
            });
        } catch (error) {
            return Result.fail(CmsNavigationEntriesError.from(error));
        }
    }
}

export const ListPublishedCmsEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublishedCmsEntriesRepositoryImpl,
    dependencies: [IdentityContext, CmsWhereMapper, CmsSortMapper, ListPublishedEntriesUseCase]
});
