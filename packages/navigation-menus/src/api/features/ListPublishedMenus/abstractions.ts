import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListPublishedMenusRepository {
    /** Published revisions of the given menus in one call; menus without one are skipped. */
    execute(menuIds: string[]): Promise<Result<NavigationMenu[], NavigationMenuPersistenceError>>;
}

export const ListPublishedMenusRepository = createAbstraction<IListPublishedMenusRepository>(
    "NavigationMenus/ListPublishedMenusRepository"
);

export namespace ListPublishedMenusRepository {
    export type Interface = IListPublishedMenusRepository;
}
