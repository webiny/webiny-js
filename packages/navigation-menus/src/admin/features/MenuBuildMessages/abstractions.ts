import { createAbstraction } from "@webiny/feature/admin";

export type MenuBuildMessageListener = (groupId: string) => void;

export interface IMenuBuildMessages {
    subscribe(listener: MenuBuildMessageListener): () => void;
    received(groupId: string): void;
}

// Sent when a build run ends, to every open tab of the user who started it.
export const MenuBuildMessages = createAbstraction<IMenuBuildMessages>(
    "NavigationMenus/MenuBuildMessages"
);

export namespace MenuBuildMessages {
    export type Interface = IMenuBuildMessages;
    export type Listener = MenuBuildMessageListener;
}
