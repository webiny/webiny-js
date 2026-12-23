import type { NavigationMenuGroup } from "./NavigationMenuGroup.js";

export class MenuGroupRoot {
    static isRoot(group: NavigationMenuGroup | undefined, menuId: string): boolean {
        return !!group && group.rootMenuId === menuId;
    }
}
