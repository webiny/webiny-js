import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import type { ListPageTranslationsInput } from "./ListPageTranslationsRepository.js";

export interface IListPageTranslationsUseCase {
    // Internal: no permission check.
    execute(
        input: ListPageTranslationsInput
    ): Promise<Result<Record<string, NavigationPage>, WbNavigationPagesError>>;
}

export const ListPageTranslationsUseCase = createAbstraction<IListPageTranslationsUseCase>(
    "NavigationMenusWb/ListPageTranslationsUseCase"
);

export namespace ListPageTranslationsUseCase {
    export type Interface = IListPageTranslationsUseCase;
}
