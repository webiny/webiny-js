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
    syncMode: NavigationMenuSyncMode;
    /** The root is published and its source hash differs from the one last synced. */
    sourceHasChanges: boolean;
    /** A forced sync is requested and not handled yet. */
    syncPending: boolean;
    /** A sync is suggested and not handled yet. */
    syncRecommended: boolean;
    publishPending: boolean;
    flags: TranslationFlagCounts;
    syncError?: NavigationMenuBuildError;
}

/** The original of a group, from its latest revision. */
export interface MenuCopiesRoot {
    menuId: string;
    title: string;
    language?: string;
    status: NavigationMenuStatus;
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
    /** Works from the root or from any copy of the group. */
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
