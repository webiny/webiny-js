import type { NavigationMenuGroupOwner } from "./NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupRequest } from "./NavigationMenuGroupRequest.js";

export class PendingDeletions {
    static of(
        request: NavigationMenuGroupRequest | null,
        owner: NavigationMenuGroupOwner
    ): Record<string, string> {
        const deleted = request?.deletedMenuIds ?? {};
        const pending: Record<string, string> = {};
        for (const menuId of Object.keys(deleted)) {
            if (!Object.hasOwn(owner.deletionsHandledAt, menuId)) {
                pending[menuId] = deleted[menuId];
            }
        }
        return pending;
    }
}
