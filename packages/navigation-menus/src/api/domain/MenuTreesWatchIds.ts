import { MenuWatchIds } from "./MenuWatchIds.js";
import type { NavigationMenu } from "./NavigationMenu.js";
import type { NavigationMenuBuild } from "./NavigationMenuBuild.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";

export interface MenuWatchIdsFailure {
    menuId: string;
    error: unknown;
}

export class MenuTreesWatchIds {
    private constructor(
        readonly watchIds: string[],
        readonly failures: MenuWatchIdsFailure[]
    ) {}

    static collect(menus: NavigationMenu[], getType: NodeTypeLookup): MenuTreesWatchIds {
        const watchIds = new Set<string>();
        const failures: MenuWatchIdsFailure[] = [];
        for (const menu of menus) {
            try {
                for (const watchId of MenuWatchIds.collect(menu.tree, getType)) {
                    watchIds.add(watchId);
                }
            } catch (error) {
                failures.push({ menuId: menu.menuId, error });
            }
        }
        return new MenuTreesWatchIds([...watchIds], failures);
    }

    failureOf(menuId: string): MenuWatchIdsFailure | undefined {
        return this.failures.find(failure => failure.menuId === menuId);
    }

    without(other: MenuTreesWatchIds): string[] {
        const known = new Set(other.watchIds);
        return this.watchIds.filter(watchId => !known.has(watchId));
    }

    withGenerated(builds: NavigationMenuBuild[]): string[] {
        const generated = builds.flatMap(build => build.generatedWatchIds);
        return [...new Set([...this.watchIds, ...generated])];
    }

    generatedOnly(builds: NavigationMenuBuild[]): string[] {
        const known = new Set(this.watchIds);
        return this.withGenerated(builds).filter(watchId => !known.has(watchId));
    }
}
