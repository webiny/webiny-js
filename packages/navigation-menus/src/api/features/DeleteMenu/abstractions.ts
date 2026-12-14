import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuHasCopiesError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IDeleteMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuHasCopiesError
    | NavigationMenuPersistenceError;

export interface IDeleteMenuUseCase {
    /** Deletes the menu with all its revisions, its settings record and, for a root, its group. */
    execute(menuId: string): Promise<Result<void, IDeleteMenuError>>;
}

export const DeleteMenuUseCase = createAbstraction<IDeleteMenuUseCase>(
    "NavigationMenus/DeleteMenuUseCase"
);

export namespace DeleteMenuUseCase {
    export type Interface = IDeleteMenuUseCase;
    export type Error = IDeleteMenuError;
}

type IDeleteMenuRepositoryError = NavigationMenuPersistenceError;

export interface IDeleteMenuRepository {
    /** Permanently deletes every revision of the menu. A menu that does not exist is ok. */
    execute(menuId: string): Promise<Result<void, IDeleteMenuRepositoryError>>;
}

export const DeleteMenuRepository = createAbstraction<IDeleteMenuRepository>(
    "NavigationMenus/DeleteMenuRepository"
);

export namespace DeleteMenuRepository {
    export type Interface = IDeleteMenuRepository;
    export type Error = IDeleteMenuRepositoryError;
}

export interface NavigationMenuAfterDeletePayload {
    menuId: string;
    groupId: string;
    /** The deleted menu was the root of its group; the group is deleted with it. */
    wasRoot: boolean;
}

/** Hook into the menu lifecycle after a menu is deleted. */
export const NavigationMenuAfterDeleteEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterDeletePayload>>
>("NavigationMenus/NavigationMenuAfterDeleteEventHandler");

export namespace NavigationMenuAfterDeleteEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterDeletePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterDeletePayload>;
}
