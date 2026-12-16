import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface MenuSlugOwnerRef {
    groupId: string;
    rootMenuId: string;
}

export interface IMenuSlugOwnerRepository {
    /**
     * The group that holds the slug: the group with that slug, else the group of a build under
     * it. `exceptGroupId` is not an owner. Null when the slug is free.
     */
    execute(
        slug: string,
        exceptGroupId?: string
    ): Promise<Result<MenuSlugOwnerRef | null, NavigationMenuPersistenceError>>;
}

export const MenuSlugOwnerRepository = createAbstraction<IMenuSlugOwnerRepository>(
    "NavigationMenus/MenuSlugOwnerRepository"
);

export namespace MenuSlugOwnerRepository {
    export type Interface = IMenuSlugOwnerRepository;
    export type Owner = MenuSlugOwnerRef;
}
