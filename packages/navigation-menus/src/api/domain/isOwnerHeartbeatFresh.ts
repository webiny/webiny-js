import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";
import { OWNER_STALE_AFTER_MS } from "./constants.js";

/**
 * The owner heartbeat alone: the token is set and the heartbeat is younger than
 * `OWNER_STALE_AFTER_MS`. It does not look at the build task.
 */
export const isOwnerHeartbeatFresh = (
    owner: NavigationMenuGroupOwner | null | undefined,
    now: Date
): boolean => {
    if (!owner || !owner.ownerToken || !owner.heartbeatAt) {
        return false;
    }
    const heartbeat = new Date(owner.heartbeatAt);
    const age = now.getTime() - heartbeat.getTime();
    return age < OWNER_STALE_AFTER_MS;
};
