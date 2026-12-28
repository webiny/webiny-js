import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuWatch } from "~/api/domain/NavigationMenuWatch.js";
import type { NavigationMenuWatchValues } from "~/api/domain/NavigationMenuWatch.js";

export interface INavigationMenuWatchTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuWatchValues>): NavigationMenuWatch;
    toStorage(record: NavigationMenuWatch): NavigationMenuWatchValues;
}

export const NavigationMenuWatchTransformer = createAbstraction<INavigationMenuWatchTransformer>(
    "NavigationMenus/NavigationMenuWatchTransformer"
);

export namespace NavigationMenuWatchTransformer {
    export type Interface = INavigationMenuWatchTransformer;
}
