import type { NavigationMenuBuildError } from "./NavigationMenuGroupOwner.js";

/** The error entries of an owner map whose menus are not members of the group any more. */
export class StaleOwnerErrors {
    /** A removal patch: `null` for every entry of a menu outside `memberIds`. */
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
