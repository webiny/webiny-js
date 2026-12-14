import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { PageListQuery } from "~/api/domain/PageListQuery.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";

export interface ListPublishedPagesInput extends PageListQuery {
    /** The menu language. Pages without this language are left out; omitted: no language filter. */
    language?: string;
}

export interface ListPublishedPagesOutput {
    pages: NavigationPage[];
    totalCount: number;
}

export interface IListPublishedPagesRepository {
    /** Published, not deleted pages matching the query, in one storage call. */
    execute(
        input: ListPublishedPagesInput
    ): Promise<Result<ListPublishedPagesOutput, WbNavigationPagesError>>;
}

export const ListPublishedPagesRepository = createAbstraction<IListPublishedPagesRepository>(
    "NavigationMenusWb/ListPublishedPagesRepository"
);

export namespace ListPublishedPagesRepository {
    export type Interface = IListPublishedPagesRepository;
}

export interface IListPublishedPagesUseCase {
    /** Internal: no permission check. */
    execute(
        input: ListPublishedPagesInput
    ): Promise<Result<ListPublishedPagesOutput, WbNavigationPagesError>>;
}

export const ListPublishedPagesUseCase = createAbstraction<IListPublishedPagesUseCase>(
    "NavigationMenusWb/ListPublishedPagesUseCase"
);

export namespace ListPublishedPagesUseCase {
    export type Interface = IListPublishedPagesUseCase;
}
