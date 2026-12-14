import { Result } from "@webiny/feature/api";
import { GetPublishedEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { NavigationCmsEntry } from "~/api/domain/NavigationCmsEntry.js";
import { toNavigationCmsEntry } from "~/api/domain/toNavigationCmsEntry.js";
import { CMS_ENTRY_NOT_AUTHORIZED } from "~/api/domain/cmsErrorCodes.js";
import { CmsNavigationEntriesError } from "~/api/domain/errors.js";
import { GetPreviewCmsEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import type { GetPreviewCmsEntryParams } from "./abstractions.js";

class GetPreviewCmsEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getPublishedEntriesByIds: GetPublishedEntriesByIdsUseCase.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface
    ) {}

    async execute({
        model,
        entryId
    }: GetPreviewCmsEntryParams): Promise<
        Result<
            NavigationCmsEntry | null,
            GetPublishedEntriesByIdsUseCase.Error | CmsNavigationEntriesError
        >
    > {
        try {
            if (entryId) {
                const result = await this.getPublishedEntriesByIds.execute(model, [entryId]);
                if (result.isFail()) {
                    if (result.error.code === CMS_ENTRY_NOT_AUTHORIZED) {
                        return Result.fail(result.error);
                    }
                    return Result.fail(new CmsNavigationEntriesError(result.error));
                }
                // Entry ids share a storage partition across models.
                const entry = result.value.find(item => item.modelId === model.modelId);
                return Result.ok(entry ? toNavigationCmsEntry(entry) : null);
            }

            const result = await this.listPublishedEntries.execute(model, {
                sort: ["lastPublishedOn_DESC"],
                limit: 1
            });
            if (result.isFail()) {
                if (result.error.code === CMS_ENTRY_NOT_AUTHORIZED) {
                    return Result.fail(result.error);
                }
                return Result.fail(new CmsNavigationEntriesError(result.error));
            }
            const [entry] = result.value.entries;
            return Result.ok(entry ? toNavigationCmsEntry(entry) : null);
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            const failure = new CmsNavigationEntriesError(cause);
            return Result.fail(failure);
        }
    }
}

export const GetPreviewCmsEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPreviewCmsEntryRepositoryImpl,
    dependencies: [GetPublishedEntriesByIdsUseCase, ListPublishedEntriesUseCase]
});
