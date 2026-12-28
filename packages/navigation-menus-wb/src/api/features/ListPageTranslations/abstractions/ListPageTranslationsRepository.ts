import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";

export interface ListPageTranslationsInput {
    rootEntryIds: string[];
    language: string;
}

export interface IListPageTranslationsRepository {
    execute(
        input: ListPageTranslationsInput
    ): Promise<Result<NavigationPage[], WbNavigationPagesError>>;
}

export const ListPageTranslationsRepository = createAbstraction<IListPageTranslationsRepository>(
    "NavigationMenusWb/ListPageTranslationsRepository"
);

export namespace ListPageTranslationsRepository {
    export type Interface = IListPageTranslationsRepository;
}
