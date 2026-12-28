import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListPublishedMenusRepository {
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
