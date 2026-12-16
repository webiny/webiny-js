import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupStorageInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupValues } from "~/api/domain/NavigationMenuGroup.js";

export interface INavigationMenuGroupTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuGroupValues>): NavigationMenuGroup;
    /** Keys that are absent or undefined are not updated. */
    toStorage(group: NavigationMenuGroupStorageInput): Partial<NavigationMenuGroupValues>;
}

export const NavigationMenuGroupTransformer = createAbstraction<INavigationMenuGroupTransformer>(
    "NavigationMenus/NavigationMenuGroupTransformer"
);

export namespace NavigationMenuGroupTransformer {
    export type Interface = INavigationMenuGroupTransformer;
}
