import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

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
}
