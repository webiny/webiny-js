import { createAbstraction } from "@webiny/feature/api";

export interface IMenuGroupSlugLock {
    isLocked(groupId: string): Promise<boolean>;
}

export const MenuGroupSlugLock = createAbstraction<IMenuGroupSlugLock>(
    "NavigationMenus/MenuGroupSlugLock"
);

export namespace MenuGroupSlugLock {
    export type Interface = IMenuGroupSlugLock;
}
