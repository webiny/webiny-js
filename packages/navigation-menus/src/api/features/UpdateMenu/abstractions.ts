import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { MenuWriteBase } from "~/api/domain/MenuWriteBase.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface UpdateMenuInput {
    menuId: string;
    token: MenuEditToken;
    title?: string;
    tree?: NavigationMenuNode[];
    /** `null` clears the menu settings. */
    settings?: Record<string, unknown> | null;
}

type IUpdateMenuError =
    | NavigationMenuChangedError
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IUpdateMenuUseCase {
    execute(input: UpdateMenuInput): Promise<Result<NavigationMenuWriteResult, IUpdateMenuError>>;
}

export const UpdateMenuUseCase = createAbstraction<IUpdateMenuUseCase>(
    "NavigationMenus/UpdateMenuUseCase"
);

export namespace UpdateMenuUseCase {
    export type Interface = IUpdateMenuUseCase;
    export type Input = UpdateMenuInput;
    export type Error = IUpdateMenuError;
}

export interface UpdateMenuRepositoryInput {
    menuId: string;
    title?: string;
    tree?: NavigationMenuNode[];
    settings?: Record<string, unknown> | null;
    /** Written when given; an editor save leaves the stored stamp untouched. */
    systemStamp?: string;
    /** System writes only: fails with NavigationMenuChangedError when the latest revision differs. */
    base?: MenuWriteBase;
}

type IUpdateMenuRepositoryError =
    | NavigationMenuChangedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IUpdateMenuRepository {
    /** Updates an unlocked draft in place, otherwise creates a new revision from the latest one. */
    execute(
        input: UpdateMenuRepositoryInput
    ): Promise<Result<NavigationMenu, IUpdateMenuRepositoryError>>;
}

export const UpdateMenuRepository = createAbstraction<IUpdateMenuRepository>(
    "NavigationMenus/UpdateMenuRepository"
);

export namespace UpdateMenuRepository {
    export type Interface = IUpdateMenuRepository;
    export type Input = UpdateMenuRepositoryInput;
    export type Error = IUpdateMenuRepositoryError;
}

export interface NavigationMenuAfterUpdatePayload {
    menu: NavigationMenu;
    original: NavigationMenu;
}

/** Hook into the menu lifecycle after a menu is updated. */
export const NavigationMenuAfterUpdateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterUpdatePayload>>
>("NavigationMenus/NavigationMenuAfterUpdateEventHandler");

export namespace NavigationMenuAfterUpdateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterUpdatePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterUpdatePayload>;
}
