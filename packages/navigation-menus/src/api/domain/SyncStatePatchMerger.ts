import { MAX_SYSTEM_WRITES } from "./constants.js";
import type { NavigationMenuSyncState } from "./NavigationMenuSyncState.js";
import type { NavigationMenuSyncStatePatch } from "./NavigationMenuSyncState.js";
import type { NavigationMenuSyncStateStorageInput } from "./NavigationMenuSyncState.js";

/** Merges a sync state patch into the stored sync state. */
export class SyncStatePatchMerger {
    /** Fields a patch sets when defined; `null` clears them. */
    private static readonly NULLABLE_FIELDS = [
        "lastSyncedSourceHash",
        "pendingStamp",
        "nextStamp",
        "adoptHandledAt",
        "systemSavedOn"
    ] as const;

    static merge(
        menuId: string,
        stored: NavigationMenuSyncState | undefined,
        patch: NavigationMenuSyncStatePatch
    ): NavigationMenuSyncStateStorageInput {
        const systemWrites: Record<string, string> = { ...stored?.systemWrites };
        if (patch.systemWrite) {
            systemWrites[patch.systemWrite.revisionId] = patch.systemWrite.savedOn;
        }
        const newestWrites = Object.entries(systemWrites)
            .sort(([, a], [, b]) => b.localeCompare(a))
            .slice(0, MAX_SYSTEM_WRITES);

        const merged: NavigationMenuSyncStateStorageInput = {
            menuId,
            systemWatchIds: patch.systemWatchIds ?? stored?.systemWatchIds ?? [],
            lastSyncedSourceHash: stored?.lastSyncedSourceHash,
            pendingStamp: stored?.pendingStamp,
            nextStamp: stored?.nextStamp,
            adoptHandledAt: stored?.adoptHandledAt,
            systemSavedOn: stored?.systemSavedOn,
            systemWrites: Object.fromEntries(newestWrites)
        };
        for (const field of SyncStatePatchMerger.NULLABLE_FIELDS) {
            const value = patch[field];
            if (value !== undefined) {
                merged[field] = value;
            }
        }
        return merged;
    }
}
