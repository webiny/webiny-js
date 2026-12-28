import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ListPagesUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";

export interface SearchNavigationPagesInput {
    search?: string | null;
    language?: string | null;
    limit?: number | null;
}

export interface SearchNavigationPagesQuery {
    search: string | null;
    language: string | null;
    limit: number;
}

export interface ISearchNavigationPagesErrors {
    listPages: ListPagesUseCase.Error;
    persistence: WbNavigationPagesError;
}

export type SearchNavigationPagesError =
    ISearchNavigationPagesErrors[keyof ISearchNavigationPagesErrors];

export interface ISearchNavigationPagesRepository {
    execute(
        query: SearchNavigationPagesQuery
    ): Promise<Result<WbNavigationPage[], SearchNavigationPagesError>>;
}

export const SearchNavigationPagesRepository = createAbstraction<ISearchNavigationPagesRepository>(
    "NavigationMenusWb/SearchNavigationPagesRepository"
);

export namespace SearchNavigationPagesRepository {
    export type Interface = ISearchNavigationPagesRepository;
    export type Error = SearchNavigationPagesError;
    export type Return = Promise<Result<WbNavigationPage[], SearchNavigationPagesError>>;
}
