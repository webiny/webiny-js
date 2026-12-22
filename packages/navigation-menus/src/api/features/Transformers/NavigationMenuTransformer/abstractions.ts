import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuCreateStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

export interface INavigationMenuTransformer {
    toStoredMenu(entry: CmsEntry<NavigationMenuValues>): StoredNavigationMenu;
    fromStorage(entry: CmsEntry<NavigationMenuValues>): NavigationMenu;
    /** Keys that are absent or undefined are not updated; null clears the stored value. */
    toStorage(menu: NavigationMenuStorageInput): Partial<NavigationMenuValues>;
    /** The values of a new menu entry: the title and every given key. */
    toCreateValues(menu: NavigationMenuCreateStorageInput): NavigationMenuValues;
    /** The current values with every given key of `menu` written over them. */
    toUpdateValues(
        menu: NavigationMenuStorageInput,
        current: NavigationMenuValues
    ): NavigationMenuValues;
}

export const NavigationMenuTransformer = createAbstraction<INavigationMenuTransformer>(
    "NavigationMenus/NavigationMenuTransformer"
);

export namespace NavigationMenuTransformer {
    export type Interface = INavigationMenuTransformer;
}
