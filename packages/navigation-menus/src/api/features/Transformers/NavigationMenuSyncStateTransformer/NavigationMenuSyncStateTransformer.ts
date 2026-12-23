import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { NavigationMenuSyncStateTransformer as TransformerAbstraction } from "./abstractions.js";
import { MenuStoredJson } from "~/api/domain/MenuStoredJson.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStateStorageInput } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStateValues } from "~/api/domain/NavigationMenuSyncState.js";

class NavigationMenuSyncStateTransformerImpl implements TransformerAbstraction.Interface {
    public fromStorage(entry: CmsEntry<NavigationMenuSyncStateValues>): NavigationMenuSyncState {
        const systemWrites = MenuStoredJson.parse<NavigationMenuSyncState["systemWrites"]>(
            entry.values.systemWrites,
            "systemWrites",
            {}
        );
        return {
            menuId: entry.values.menuId,
            lastSyncedSourceHash: entry.values.lastSyncedSourceHash || undefined,
            pendingStamp: entry.values.pendingStamp || undefined,
            nextStamp: entry.values.nextStamp || undefined,
            adoptHandledAt: entry.values.adoptHandledAt || undefined,
            systemSavedOn: entry.values.systemSavedOn || undefined,
            systemWrites
        };
    }

    /** undefined = not updated, null = clear. */
    public toStorage(record: NavigationMenuSyncStateStorageInput): NavigationMenuSyncStateValues {
        const values: NavigationMenuSyncStateValues = { menuId: record.menuId };

        if (record.lastSyncedSourceHash !== undefined) {
            values.lastSyncedSourceHash = record.lastSyncedSourceHash;
        }
        if (record.pendingStamp !== undefined) {
            values.pendingStamp = record.pendingStamp;
        }
        if (record.nextStamp !== undefined) {
            values.nextStamp = record.nextStamp;
        }
        if (record.adoptHandledAt !== undefined) {
            values.adoptHandledAt = record.adoptHandledAt;
        }
        if (record.systemSavedOn !== undefined) {
            values.systemSavedOn = record.systemSavedOn;
        }
        if (record.systemWrites !== undefined) {
            values.systemWrites = JSON.stringify(record.systemWrites);
        }

        return values;
    }
}

export const NavigationMenuSyncStateTransformer = TransformerAbstraction.createImplementation({
    implementation: NavigationMenuSyncStateTransformerImpl,
    dependencies: []
});
