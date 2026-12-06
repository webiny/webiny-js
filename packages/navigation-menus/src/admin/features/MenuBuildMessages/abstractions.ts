import { createAbstraction } from "@webiny/feature/admin";

/** Called with the id of the group whose build run ended. */
export type MenuBuildMessageListener = (groupId: string) => void;

export interface IMenuBuildMessages {
    /** Adds a listener; the returned function removes it. */
    subscribe(listener: MenuBuildMessageListener): () => void;
    /** Tells every listener that the group's build run ended. */
    received(groupId: string): void;
}

/**
 * The group build task's websocket messages (`navigationMenus.build`), sent when a run ends, to every
 * open tab of the user who started it. The menu list and the editor subscribe while mounted and
 * read the build state back; nothing polls while they are open.
 */
export const MenuBuildMessages = createAbstraction<IMenuBuildMessages>(
    "NavigationMenus/MenuBuildMessages"
);

export namespace MenuBuildMessages {
    export type Interface = IMenuBuildMessages;
    export type Listener = MenuBuildMessageListener;
}
