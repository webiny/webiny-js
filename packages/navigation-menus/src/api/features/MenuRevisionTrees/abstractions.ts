import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IMenuRevisionTreesRepository {
    /** Every revision of the menu in one read, newest first. */
    listRevisions(
        menuId: string
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>>;
}

export const MenuRevisionTreesRepository = createAbstraction<IMenuRevisionTreesRepository>(
    "NavigationMenus/MenuRevisionTreesRepository"
);

export namespace MenuRevisionTreesRepository {
    export type Interface = IMenuRevisionTreesRepository;
}
