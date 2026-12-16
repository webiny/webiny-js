import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsValues } from "~/api/domain/NavigationMenuSettingsRecord.js";

export interface INavigationMenuSettingsTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuSettingsValues>): NavigationMenuSettingsRecord;
    /** Keys that are absent or undefined are not updated; null clears the stored value. */
    toStorage(record: NavigationMenuSettingsStorageInput): Partial<NavigationMenuSettingsValues>;
}

export const NavigationMenuSettingsTransformer =
    createAbstraction<INavigationMenuSettingsTransformer>(
        "NavigationMenus/NavigationMenuSettingsTransformer"
    );

export namespace NavigationMenuSettingsTransformer {
    export type Interface = INavigationMenuSettingsTransformer;
}
