import { createAbstraction } from "@webiny/feature/api";

export interface INavigationMenuWatchTrigger {
    /**
     * Rebuilds the menus that watch any of the given ids. Never rejects; failures are logged.
     */
    execute(watchIds: string[]): Promise<void>;
}

/**
 * Apps resolve this as an optional dependency: projects without navigation menus register
 * no implementation.
 */
export const NavigationMenuWatchTrigger = createAbstraction<INavigationMenuWatchTrigger>(
    "NavigationMenus/WatchTrigger"
);

export namespace NavigationMenuWatchTrigger {
    export type Interface = INavigationMenuWatchTrigger;
}
