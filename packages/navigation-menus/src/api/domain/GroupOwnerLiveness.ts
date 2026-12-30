import type { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";
import { OWNER_STALE_AFTER_MS } from "./constants.js";

export class GroupOwnerLiveness {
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
