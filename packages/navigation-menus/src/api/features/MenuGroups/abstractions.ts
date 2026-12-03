import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

export interface IMenuGroupPage {
    items: NavigationMenuGroup[];
    cursor?: string;
}

type IMenuGroupRepositoryError = NavigationMenuPersistenceError | NavigationMenuNotFoundError;

export interface IMenuGroupRepository {
    get(
        groupId: string
    ): Promise<Result<NavigationMenuGroup | null, NavigationMenuPersistenceError>>;
    findBySlug(
        slug: string
    ): Promise<Result<NavigationMenuGroup | null, NavigationMenuPersistenceError>>;
    listByGroupIds(
        groupIds: string[]
    ): Promise<Result<NavigationMenuGroup[], NavigationMenuPersistenceError>>;
    /** One batched get by ids; groups that do not exist are skipped. */
    getMany(
        groupIds: string[]
    ): Promise<Result<NavigationMenuGroup[], NavigationMenuPersistenceError>>;
    listPage(
        after: string | undefined,
        limit: number
    ): Promise<Result<IMenuGroupPage, NavigationMenuPersistenceError>>;
    create(
        group: NavigationMenuGroup
    ): Promise<Result<NavigationMenuGroup, NavigationMenuPersistenceError>>;
    updateSlug(
        groupId: string,
        slug: string
    ): Promise<Result<NavigationMenuGroup, IMenuGroupRepositoryError>>;
    delete(groupId: string): Promise<Result<void, IMenuGroupRepositoryError>>;
}

export const MenuGroupRepository = createAbstraction<IMenuGroupRepository>(
    "NavigationMenus/MenuGroupRepository"
);

export namespace MenuGroupRepository {
    export type Interface = IMenuGroupRepository;
    export type Error = IMenuGroupRepositoryError;
    export type Page = IMenuGroupPage;
}
