import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerStorageInput } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerValues } from "~/api/domain/NavigationMenuGroupOwner.js";

export interface INavigationMenuGroupOwnerTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuGroupOwnerValues>): NavigationMenuGroupOwner;
    /** Keys that are absent or undefined are not updated; null clears the stored value. */
    toStorage(
        record: NavigationMenuGroupOwnerStorageInput
    ): Partial<NavigationMenuGroupOwnerValues>;
}

export const NavigationMenuGroupOwnerTransformer =
    createAbstraction<INavigationMenuGroupOwnerTransformer>(
        "NavigationMenus/NavigationMenuGroupOwnerTransformer"
    );

export namespace NavigationMenuGroupOwnerTransformer {
    export type Interface = INavigationMenuGroupOwnerTransformer;
}
