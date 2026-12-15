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
    /** Title search text; `null` lists without one. */
    search: string | null;
    /** Only pages in this language; `null` for every language. */
    language: string | null;
    limit: number;
}

export interface ISearchNavigationPagesErrors {
    listPages: ListPagesUseCase.Error;
    persistence: WbNavigationPagesError;
}

type SearchNavigationPagesError = ISearchNavigationPagesErrors[keyof ISearchNavigationPagesErrors];

export interface ISearchNavigationPagesRepository {
    /**
     * The latest revisions through Website Builder's page list, with the caller's access; with a
     * search, also the pages whose published title matches (read by entry id with the caller's
     * access, after the latest-title hits); then one published read for those pages.
     */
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

export interface ISearchNavigationPagesUseCase {
    /** Pages for the page picker; the caller needs Website Builder page read. */
    execute(
        input: SearchNavigationPagesInput
    ): Promise<Result<WbNavigationPage[], SearchNavigationPagesError>>;
}

export const SearchNavigationPagesUseCase = createAbstraction<ISearchNavigationPagesUseCase>(
    "NavigationMenusWb/SearchNavigationPagesUseCase"
);

export namespace SearchNavigationPagesUseCase {
    export type Interface = ISearchNavigationPagesUseCase;
    export type Input = SearchNavigationPagesInput;
    export type Error = SearchNavigationPagesError;
    export type Return = Promise<Result<WbNavigationPage[], SearchNavigationPagesError>>;
}
