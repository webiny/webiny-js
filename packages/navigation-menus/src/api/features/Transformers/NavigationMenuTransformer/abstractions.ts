import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuCreateStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

export interface INavigationMenuTransformer {
    toStoredMenu(entry: CmsEntry<NavigationMenuValues>): StoredNavigationMenu;
    // Keys that are absent or undefined are not updated; null clears the stored value.
    toStorage(menu: NavigationMenuStorageInput): Partial<NavigationMenuValues>;
    toCreateValues(menu: NavigationMenuCreateStorageInput): NavigationMenuValues;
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
