import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuIdentity } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

/** A revision as the repository reads it. */
export interface MenuRevisionRecord {
    id: string;
    version: number;
    status: NavigationMenuStatus;
    savedOn: string;
    savedBy: NavigationMenuIdentity;
}

export interface NavigationMenuRevisionItem extends MenuRevisionRecord {
    /** The system's last write into the revision is its current `savedOn`. */
    bySync: boolean;
}

type IListMenuRevisionsError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IListMenuRevisionsUseCase {
    execute(menuId: string): Promise<Result<NavigationMenuRevisionItem[], IListMenuRevisionsError>>;
}

export const ListMenuRevisionsUseCase = createAbstraction<IListMenuRevisionsUseCase>(
    "NavigationMenus/ListMenuRevisionsUseCase"
);

export namespace ListMenuRevisionsUseCase {
    export type Interface = IListMenuRevisionsUseCase;
    export type Output = NavigationMenuRevisionItem[];
    export type Error = IListMenuRevisionsError;
}

type IListMenuRevisionsRepositoryError =
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IListMenuRevisionsRepository {
    execute(
        menuId: string
    ): Promise<Result<MenuRevisionRecord[], IListMenuRevisionsRepositoryError>>;
}

export const ListMenuRevisionsRepository = createAbstraction<IListMenuRevisionsRepository>(
    "NavigationMenus/ListMenuRevisionsRepository"
);

export namespace ListMenuRevisionsRepository {
    export type Interface = IListMenuRevisionsRepository;
    export type Error = IListMenuRevisionsRepositoryError;
}
