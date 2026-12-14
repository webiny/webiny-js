import type { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";
import { OWNER_STALE_AFTER_MS } from "./constants.js";

/** Whether a group owner is still building the group. */
export class GroupOwnerLiveness {
    /**
     * The owner heartbeat alone: the token is set and the heartbeat is younger than
     * `OWNER_STALE_AFTER_MS`. It does not look at the build task.
     */
    static isHeartbeatFresh(
        owner: NavigationMenuGroupOwner | null | undefined,
        now: Date
    ): boolean {
        if (!owner || !owner.ownerToken || !owner.heartbeatAt) {
            return false;
        }
        const heartbeat = new Date(owner.heartbeatAt);
        const age = now.getTime() - heartbeat.getTime();
        return age < OWNER_STALE_AFTER_MS;
    }

    /**
     * An owner is alive when its token is set, its heartbeat is younger than `OWNER_STALE_AFTER_MS`
     * and its build task is active (or it has no task yet).
     */
    static async isAlive(
        owner: NavigationMenuGroupOwner | null | undefined,
        buildTaskStatus: BuildTaskStatus.Interface,
        now: Date
    ): Promise<boolean> {
        if (!owner || !GroupOwnerLiveness.isHeartbeatFresh(owner, now)) {
            return false;
        }
        if (!owner.buildTaskId) {
            return true;
        }
        return buildTaskStatus.isActive(owner.buildTaskId);
    }
}
