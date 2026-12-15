import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";

export interface IListPublishedPagesByEntryIdsRepository {
    /** Published, not deleted pages for the given entry ids, in one storage call. */
    execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>>;
}

export const ListPublishedPagesByEntryIdsRepository =
    createAbstraction<IListPublishedPagesByEntryIdsRepository>(
        "NavigationMenusWb/ListPublishedPagesByEntryIdsRepository"
    );

export namespace ListPublishedPagesByEntryIdsRepository {
    export type Interface = IListPublishedPagesByEntryIdsRepository;
}

export interface IListPublishedPagesByEntryIdsUseCase {
    /** Internal: no permission check. */
    execute(entryIds: string[]): Promise<Result<NavigationPage[], WbNavigationPagesError>>;
}

export const ListPublishedPagesByEntryIdsUseCase =
    createAbstraction<IListPublishedPagesByEntryIdsUseCase>(
        "NavigationMenusWb/ListPublishedPagesByEntryIdsUseCase"
    );

export namespace ListPublishedPagesByEntryIdsUseCase {
    export type Interface = IListPublishedPagesByEntryIdsUseCase;
}
