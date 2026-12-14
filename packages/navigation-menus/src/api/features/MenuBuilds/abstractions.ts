import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildKey } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IMenuBuildPage {
    items: NavigationMenuBuild[];
    cursor?: string;
}

export interface IMenuBuildRepository {
    get(
        key: NavigationMenuBuildKey
    ): Promise<Result<NavigationMenuBuild | null, NavigationMenuPersistenceError>>;
    /** One batched get by ids; keys without a build are skipped. */
    getMany(
        keys: NavigationMenuBuildKey[]
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>>;
    listByGroup(
        groupId: string
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>>;
    /** Editor-time slug checks only, never on website reads. */
    listBySlug(
        slug: string
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>>;
    listPage(
        after: string | undefined,
        limit: number
    ): Promise<Result<IMenuBuildPage, NavigationMenuPersistenceError>>;
    /** Creates or replaces. */
    save(build: NavigationMenuBuild): Promise<Result<void, NavigationMenuPersistenceError>>;
    deleteMany(
        keys: NavigationMenuBuildKey[]
    ): Promise<Result<void, NavigationMenuPersistenceError>>;
}

export const MenuBuildRepository = createAbstraction<IMenuBuildRepository>(
    "NavigationMenus/MenuBuildRepository"
);

export namespace MenuBuildRepository {
    export type Interface = IMenuBuildRepository;
    export type Page = IMenuBuildPage;
}
