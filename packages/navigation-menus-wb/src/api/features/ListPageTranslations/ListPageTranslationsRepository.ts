import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { ListPublishedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { PageModelProvider } from "@webiny/api-website-builder/domain/page/abstractions.js";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import { WbNavigationPagesError } from "~/api/domain/errors.js";
import { NavigationPageMapper } from "~/api/domain/NavigationPageMapper.js";
import { PageListSortMapper } from "~/api/domain/PageListSortMapper.js";
import { ListPageTranslationsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { ListPageTranslationsInput } from "./abstractions/index.js";

const TRANSLATIONS_PER_ROOT = 100;
const MAX_TRANSLATIONS = 1000;

class ListPageTranslationsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly pageModelProvider: PageModelProvider.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly listPublishedEntries: ListPublishedEntriesUseCase.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(
        input: ListPageTranslationsInput
    ): Promise<Result<NavigationPage[], WbNavigationPagesError>> {
        if (input.rootEntryIds.length === 0) {
            return Result.ok([]);
        }

        try {
            const model = await this.pageModelProvider.get();
            // `properties` is searchable JSON: one key per condition, combined with `AND`.
            const where = this.whereMapper.map({
                fields: model.fields,
                input: {
                    AND: [
                        { properties: { sourcePage_in: input.rootEntryIds } },
                        { properties: { language: input.language } }
                    ]
                }
            });
            const sortInput = PageListSortMapper.map(["publishedOn_DESC"]);
            const sort = this.sortMapper.map({
                fields: model.fields,
                input: sortInput
            });

            const wanted = input.rootEntryIds.length * TRANSLATIONS_PER_ROOT;
            const limit = Math.min(wanted, MAX_TRANSLATIONS);
            if (wanted > limit) {
                this.logger.warn(
                    { roots: input.rootEntryIds.length, limit },
                    "Page translations exceed the read limit; the oldest translations are not seen."
                );
            }

            const result = await this.identityContext.withoutAuthorization(() => {
                return this.listPublishedEntries.execute(model, { where, sort, limit });
            });
            if (result.isFail()) {
                return Result.fail(new WbNavigationPagesError(result.error));
            }

            return Result.ok(
                result.value.entries.map(entry => NavigationPageMapper.fromCmsEntry(entry))
            );
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            return Result.fail(new WbNavigationPagesError(cause));
        }
    }
}

export const ListPageTranslationsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPageTranslationsRepositoryImpl,
    dependencies: [
        IdentityContext,
        PageModelProvider,
        CmsWhereMapper,
        CmsSortMapper,
        ListPublishedEntriesUseCase,
        Logger
    ]
});
