import type { NavigationMenuSettingsRecord } from "./NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "./NavigationMenuSyncState.js";
import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";

// Where a language copy stands against its source. */
export class CopySync {
    // The source tree hash of the copy's last sync, or of its creation.
    static lastSyncedHash(
        record: NavigationMenuSettingsRecord,
        state: NavigationMenuSyncState | null | undefined
    ): string | undefined {
        return state?.lastSyncedSourceHash ?? record.clonedSourceHash;
    }

    // The copy's time in `requestedAt` when the sync step has not handled it yet.
    static pendingSince(
        menuId: string,
        requestedAt: Record<string, string> | undefined,
        owner: NavigationMenuGroupOwner | null
    ): string | undefined {
        if (!requestedAt || !Object.hasOwn(requestedAt, menuId)) {
            return undefined;
        }
        let handledAt = "";
        if (owner && Object.hasOwn(owner.syncHandledAt, menuId)) {
            handledAt = owner.syncHandledAt[menuId];
        }
        const time = requestedAt[menuId];
        return time && time > handledAt ? time : undefined;
    }
}
