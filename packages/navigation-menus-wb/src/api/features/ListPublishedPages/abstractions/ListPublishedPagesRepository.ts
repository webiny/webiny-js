import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { PageListQuery } from "~/api/domain/PageListQuery.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";

export interface ListPublishedPagesInput extends PageListQuery {
    language?: string;
}

export interface ListPublishedPagesOutput {
    pages: NavigationPage[];
    totalCount: number;
}

export interface IListPublishedPagesRepository {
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
