import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestStorageInput } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestValues } from "~/api/domain/NavigationMenuGroupRequest.js";

export interface INavigationMenuGroupRequestTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuGroupRequestValues>): NavigationMenuGroupRequest;
    /** Keys that are undefined are not updated. */
    toStorage(
        record: NavigationMenuGroupRequestStorageInput
    ): Partial<NavigationMenuGroupRequestValues>;
}

export const NavigationMenuGroupRequestTransformer =
    createAbstraction<INavigationMenuGroupRequestTransformer>(
        "NavigationMenus/NavigationMenuGroupRequestTransformer"
    );

export namespace NavigationMenuGroupRequestTransformer {
    export type Interface = INavigationMenuGroupRequestTransformer;
}
