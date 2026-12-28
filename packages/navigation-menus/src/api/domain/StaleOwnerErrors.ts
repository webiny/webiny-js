import type { NavigationMenuBuildError } from "./NavigationMenuGroupOwner.js";

export class StaleOwnerErrors {
    static removals(
        errors: Record<string, NavigationMenuBuildError>,
        memberIds: Set<string>
    ): Record<string, null> {
        const removals: Record<string, null> = {};
        for (const menuId of Object.keys(errors)) {
            if (!memberIds.has(menuId)) {
                removals[menuId] = null;
            }
        }
        return removals;
    }
}
