import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuStorageInput } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";

export interface INavigationMenuTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuValues>): NavigationMenu;
    /** Keys that are absent or undefined are not updated; null clears the stored value. */
    toStorage(menu: NavigationMenuStorageInput): Partial<NavigationMenuValues>;
}

export const NavigationMenuTransformer = createAbstraction<INavigationMenuTransformer>(
    "NavigationMenus/NavigationMenuTransformer"
);

export namespace NavigationMenuTransformer {
    export type Interface = INavigationMenuTransformer;
}
