import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IListStoredMenuRevisionsRepository {
    // Newest first.
    execute(
        menuId: string
    ): Promise<Result<StoredNavigationMenu[], NavigationMenuPersistenceError>>;
}

export const ListStoredMenuRevisionsRepository =
    createAbstraction<IListStoredMenuRevisionsRepository>(
        "NavigationMenus/ListStoredMenuRevisionsRepository"
    );

export namespace ListStoredMenuRevisionsRepository {
    export type Interface = IListStoredMenuRevisionsRepository;
}
