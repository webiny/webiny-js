import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildValues } from "~/api/domain/NavigationMenuBuild.js";

export interface INavigationMenuBuildTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuBuildValues>): NavigationMenuBuild;
    toStorage(record: NavigationMenuBuild): Partial<NavigationMenuBuildValues>;
}

export const NavigationMenuBuildTransformer = createAbstraction<INavigationMenuBuildTransformer>(
    "NavigationMenus/NavigationMenuBuildTransformer"
);

export namespace NavigationMenuBuildTransformer {
    export type Interface = INavigationMenuBuildTransformer;
}
