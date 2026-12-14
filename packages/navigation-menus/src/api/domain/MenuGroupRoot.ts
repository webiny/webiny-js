import type { NavigationMenuGroup } from "./NavigationMenuGroup.js";

/** The root menu of a menu group: the menu its language copies sync from. */
export class MenuGroupRoot {
    static isRoot(group: NavigationMenuGroup | undefined, menuId: string): boolean {
        return !!group && group.rootMenuId === menuId;
    }
}
