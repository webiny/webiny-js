import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { WbNavigationPage } from "~/api/domain/WbNavigationPage.js";
import type { SearchNavigationPagesError } from "./SearchNavigationPagesRepository.js";
import type { SearchNavigationPagesInput } from "./SearchNavigationPagesRepository.js";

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
