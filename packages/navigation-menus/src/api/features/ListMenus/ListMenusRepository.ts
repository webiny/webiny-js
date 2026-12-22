import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { ListMenusRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

interface ListMenusWhereInput {
    language?: string;
}

class ListMenusRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly listEntriesRepository: ListEntriesRepository.Interface,
        private readonly getPublishedEntriesByIdsRepository: GetPublishedEntriesByIdsRepository.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly transformer: NavigationMenuTransformer.Interface
    ) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<RepositoryAbstraction.Output, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(NAVIGATION_MENU_MODEL_ID);
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            const whereInput: ListMenusWhereInput = {};
            if (input.language) {
                whereInput.language = input.language;
            }

            const latestResult = await this.listEntriesRepository.execute<NavigationMenuValues>(
                model,
                {
                    where: {
                        ...this.whereMapper.map({ fields: model.fields, input: whereInput }),
                        latest: true
                    },
                    sort: this.sortMapper.map({
                        fields: model.fields,
                        input: ["title_ASC"]
                    }),
                    search: input.search || undefined,
                    limit: input.limit,
                    after: input.after
                }
            );
            if (latestResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(latestResult.error));
            }
            const { entries, meta } = latestResult.value;

            const entryIds = entries.map(entry => entry.entryId);
            const publishedResult =
                await this.getPublishedEntriesByIdsRepository.execute<NavigationMenuValues>(
                    model,
                    entryIds
                );
            if (publishedResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(publishedResult.error));
            }

            const publishedIds = new Map<string, string>();
            for (const entry of publishedResult.value) {
                if (!entry.wbyDeleted) {
                    publishedIds.set(entry.entryId, entry.id);
                }
            }

            return Result.ok({
                items: entries.map(entry => ({
                    menu: this.transformer.toStoredMenu(entry),
                    publishedRevisionId: publishedIds.get(entry.entryId) ?? null
                })),
                meta: {
                    cursor: meta.cursor,
                    hasMoreItems: meta.hasMoreItems,
                    totalCount: meta.totalCount
                }
            });
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const ListMenusRepository = RepositoryAbstraction.createImplementation({
    implementation: ListMenusRepositoryImpl,
    dependencies: [
        GetModelRepository,
        ListEntriesRepository,
        GetPublishedEntriesByIdsRepository,
        CmsWhereMapper,
        CmsSortMapper,
        NavigationMenuTransformer
    ]
});
