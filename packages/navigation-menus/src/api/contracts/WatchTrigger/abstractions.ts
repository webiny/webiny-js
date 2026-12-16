import { createAbstraction } from "@webiny/feature/api";

export interface INavigationMenuWatchTrigger {
    /**
     * Rebuilds the menus that watch any of the given ids. Never rejects; failures are logged.
     */
    execute(watchIds: string[]): Promise<void>;
}

/**
 * Bridge packages (`@webiny/navigation-menus-wb` and `@webiny/navigation-menus-cms`) resolve this as a required dependency:
 * they are registered only when navigation menus are on.
 */
export const NavigationMenuWatchTrigger = createAbstraction<INavigationMenuWatchTrigger>(
    "NavigationMenus/WatchTrigger"
);

export namespace NavigationMenuWatchTrigger {
    export type Interface = INavigationMenuWatchTrigger;
}
