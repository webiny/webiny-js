import { createAbstraction } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type {
    NavigationMenuSyncState,
    NavigationMenuSyncStateStorageInput,
    NavigationMenuSyncStateValues
} from "~/api/domain/NavigationMenuSyncState.js";

export interface INavigationMenuSyncStateTransformer {
    fromStorage(entry: CmsEntry<NavigationMenuSyncStateValues>): NavigationMenuSyncState;
    toStorage(record: NavigationMenuSyncStateStorageInput): Partial<NavigationMenuSyncStateValues>;
}

export const NavigationMenuSyncStateTransformer =
    createAbstraction<INavigationMenuSyncStateTransformer>(
        "NavigationMenus/NavigationMenuSyncStateTransformer"
    );

export namespace NavigationMenuSyncStateTransformer {
    export type Interface = INavigationMenuSyncStateTransformer;
}
