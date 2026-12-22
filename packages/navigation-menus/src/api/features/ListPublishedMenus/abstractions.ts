import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListPublishedMenusRepository {
    /** Published revisions of the given menus in one call; menus without one are skipped. */
    execute(
        menuIds: string[]
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>>;
}

export const ListPublishedMenusRepository = createAbstraction<IListPublishedMenusRepository>(
    "NavigationMenus/ListPublishedMenusRepository"
);

export namespace ListPublishedMenusRepository {
    export type Interface = IListPublishedMenusRepository;
}
