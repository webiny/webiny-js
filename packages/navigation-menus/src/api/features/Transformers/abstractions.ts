import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenu, NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type {
    NavigationMenuGroup,
    NavigationMenuGroupValues
} from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuSettingsRecord,
    NavigationMenuSettingsValues
} from "~/api/domain/NavigationMenuSettingsRecord.js";

export interface INavigationMenuTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuValues>): NavigationMenu;
    toStorage(menu: Partial<NavigationMenu>): Partial<NavigationMenuValues>;
}

export const NavigationMenuTransformer = createAbstraction<INavigationMenuTransformer>(
    "NavigationMenus/NavigationMenuTransformer"
);

export namespace NavigationMenuTransformer {
    export type Interface = INavigationMenuTransformer;
}

export interface INavigationMenuGroupTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuGroupValues>): NavigationMenuGroup;
    toStorage(group: Partial<NavigationMenuGroup>): Partial<NavigationMenuGroupValues>;
}

export const NavigationMenuGroupTransformer = createAbstraction<INavigationMenuGroupTransformer>(
    "NavigationMenus/NavigationMenuGroupTransformer"
);

export namespace NavigationMenuGroupTransformer {
    export type Interface = INavigationMenuGroupTransformer;
}

export interface INavigationMenuSettingsTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuSettingsValues>): NavigationMenuSettingsRecord;
    toStorage(record: Partial<NavigationMenuSettingsRecord>): Partial<NavigationMenuSettingsValues>;
}

export const NavigationMenuSettingsTransformer =
    createAbstraction<INavigationMenuSettingsTransformer>(
        "NavigationMenus/NavigationMenuSettingsTransformer"
    );

export namespace NavigationMenuSettingsTransformer {
    export type Interface = INavigationMenuSettingsTransformer;
}
