import type { NavigationMenu } from "./NavigationMenu.js";
import type { NavigationMenuSyncState } from "./NavigationMenuSyncState.js";

export const isPublishPending = (
    latest: NavigationMenu,
    published: NavigationMenu | null,
    state: NavigationMenuSyncState | null
): boolean => {
    const stamp = latest.systemStamp;
    if (!state || !stamp) {
        return false;
    }
    if (stamp !== state.pendingStamp && stamp !== state.nextStamp) {
        return false;
    }
    return !published || published.systemStamp !== stamp;
};
