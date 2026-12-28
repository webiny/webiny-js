import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsStorageValues } from "~/api/domain/NavigationSettings.js";

export interface INavigationSettingsTransformer {
    fromStorage(entry: CmsEntry<NavigationSettingsStorageValues>): NavigationSettings;
    toStorage(settings: NavigationSettings): NavigationSettingsStorageValues;
}

export const NavigationSettingsTransformer = createAbstraction<INavigationSettingsTransformer>(
    "NavigationMenus/NavigationSettingsTransformer"
);

export namespace NavigationSettingsTransformer {
    export type Interface = INavigationSettingsTransformer;
}
