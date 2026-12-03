import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuSyncStateTransformer as TransformerAbstraction } from "./abstractions.js";
import type {
    NavigationMenuSyncState,
    NavigationMenuSyncStateValues
} from "~/api/domain/NavigationMenuSyncState.js";

class NavigationMenuSyncStateTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuSyncStateValues>): NavigationMenuSyncState {
        return {
            menuId: entry.values.menuId,
            systemWatchIds: entry.values.systemWatchIds || []
        };
    }

    public toStorage(record: NavigationMenuSyncState): NavigationMenuSyncStateValues {
        return {
            menuId: record.menuId,
            systemWatchIds: record.systemWatchIds
        };
    }
}

export const NavigationMenuSyncStateTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuSyncStateTransformerImpl,
    dependencies: []
});
