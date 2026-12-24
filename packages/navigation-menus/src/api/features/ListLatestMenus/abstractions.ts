import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListLatestMenusRepository {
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
