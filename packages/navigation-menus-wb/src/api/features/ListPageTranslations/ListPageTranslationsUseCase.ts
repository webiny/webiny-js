import { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import { ListPublishedPagesByEntryIdsUseCase } from "~/api/features/ListPublishedPagesByEntryIds/abstractions.js";
import { ListPageTranslationsRepository } from "./abstractions.js";
import { ListPageTranslationsUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { ListPageTranslationsInput } from "./abstractions.js";

class ListPageTranslationsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly repository: ListPageTranslationsRepository.Interface,
        private readonly listPublishedPages: ListPublishedPagesByEntryIdsUseCase.Interface
    ) {}

    async execute(
        input: ListPageTranslationsInput
    ): Promise<Result<Record<string, NavigationPage>, WbNavigationPagesError>> {
        const translations = await this.repository.execute(input);
        if (translations.isFail()) {
            return Result.fail(translations.error);
        }

        const roots = await this.listPublishedPages.execute(input.rootEntryIds);
        if (roots.isFail()) {
            return Result.fail(roots.error);
        }

        // A root counts as its own language's version; a root without a language counts for none.
        const candidates = [
            ...translations.value,
            ...roots.value.filter(page => page.language === input.language)
        ];

        const pages: Record<string, NavigationPage> = {};
        for (const page of candidates) {
            let current: NavigationPage | undefined;
            if (Object.hasOwn(pages, page.rootEntryId)) {
                current = pages[page.rootEntryId];
            }
            if (!current || (page.lastPublishedOn ?? "") > (current.lastPublishedOn ?? "")) {
                pages[page.rootEntryId] = page;
            }
        }

        return Result.ok(pages);
    }
}

export const ListPageTranslationsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPageTranslationsUseCaseImpl,
    dependencies: [ListPageTranslationsRepository, ListPublishedPagesByEntryIdsUseCase]
});
