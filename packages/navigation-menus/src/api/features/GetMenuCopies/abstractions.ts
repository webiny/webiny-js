import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuStatus } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { TranslationFlagCounts } from "~/api/domain/TranslationFlags.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface MenuCopyStatus {
    menuId: string;
    title: string;
    language?: string;
    status: NavigationMenuStatus;
    changesPending: boolean;
    syncMode: NavigationMenuSyncMode;
    sourceHasChanges: boolean;
    syncPending: boolean;
    syncRecommended: boolean;
    publishPending: boolean;
    flags: TranslationFlagCounts;
    syncError?: NavigationMenuBuildError;
}

export interface MenuCopiesRoot {
    menuId: string;
    title: string;
    language?: string;
    status: NavigationMenuStatus;
    changesPending: boolean;
}

export interface MenuCopies {
    rootMenuId: string;
    root: MenuCopiesRoot;
    copies: MenuCopyStatus[];
}

type IGetMenuCopiesError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IGetMenuCopiesUseCase {
    execute(menuId: string): Promise<Result<MenuCopies, IGetMenuCopiesError>>;
}

export const GetMenuCopiesUseCase = createAbstraction<IGetMenuCopiesUseCase>(
    "NavigationMenus/GetMenuCopiesUseCase"
);

export namespace GetMenuCopiesUseCase {
    export type Interface = IGetMenuCopiesUseCase;
    export type Output = MenuCopies;
    export type Error = IGetMenuCopiesError;
}
