import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListLatestMenusRepository {
    /** Latest revisions of the given menus in one call; menus that do not exist are skipped. */
    execute(
        menuIds: string[]
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>>;
}

export const ListLatestMenusRepository = createAbstraction<IListLatestMenusRepository>(
    "NavigationMenus/ListLatestMenusRepository"
);

export namespace ListLatestMenusRepository {
    export type Interface = IListLatestMenusRepository;
}
