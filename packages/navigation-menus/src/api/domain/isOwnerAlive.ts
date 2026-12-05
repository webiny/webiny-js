import type { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";
import { isOwnerHeartbeatFresh } from "./isOwnerHeartbeatFresh.js";

/**
 * An owner is alive when its token is set, its heartbeat is younger than `OWNER_STALE_AFTER_MS`
 * and its build task is active (or it has no task yet).
 */
export const isOwnerAlive = async (
    owner: NavigationMenuGroupOwner | null | undefined,
    buildTaskStatus: BuildTaskStatus.Interface,
    now: Date
): Promise<boolean> => {
    if (!owner || !isOwnerHeartbeatFresh(owner, now)) {
        return false;
    }
    if (!owner.buildTaskId) {
        return true;
    }
    return buildTaskStatus.isActive(owner.buildTaskId);
};
