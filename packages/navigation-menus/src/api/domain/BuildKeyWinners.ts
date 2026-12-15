import { BuildRecordId } from "./BuildRecordId.js";
import type { NavigationMenu } from "./NavigationMenu.js";
import type { NavigationMenuGroup } from "./NavigationMenuGroup.js";

/**
 * One menu is built per build key (group slug and language): the root wins, else the earlier
 * creation, else the lower id.
 */
export class BuildKeyWinners {
    private constructor(
        /** The winning menus, in menu id order. */
        readonly winners: NavigationMenu[],
        /** The menus that lost their key to another menu, in rank order. */
        readonly losers: NavigationMenu[]
    ) {}

    static select(menus: NavigationMenu[], group: NavigationMenuGroup): BuildKeyWinners {
        const candidates = [...menus].sort((a, b) => a.menuId.localeCompare(b.menuId));
        const ranked = [...candidates].sort(
            (a, b) =>
                BuildKeyWinners.rank(a, group) - BuildKeyWinners.rank(b, group) ||
                a.createdOn.localeCompare(b.createdOn) ||
                a.menuId.localeCompare(b.menuId)
        );
        const winnerIds = new Set<string>();
        const losers: NavigationMenu[] = [];
        const winnersByKey = new Set<string>();
        for (const menu of ranked) {
            const keyId = BuildRecordId.from({
                slug: group.slug,
                language: menu.language
            }).toString();
            if (winnersByKey.has(keyId)) {
                losers.push(menu);
            } else {
                winnersByKey.add(keyId);
                winnerIds.add(menu.menuId);
            }
        }
        const winners = candidates.filter(menu => winnerIds.has(menu.menuId));
        return new BuildKeyWinners(winners, losers);
    }

    private static rank(menu: NavigationMenu, group: NavigationMenuGroup): number {
        return menu.menuId === group.rootMenuId ? 0 : 1;
    }
}
