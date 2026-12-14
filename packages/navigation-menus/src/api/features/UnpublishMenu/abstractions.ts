import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface UnpublishMenuInput {
    menuId: string;
    token: MenuEditToken;
}

type IUnpublishMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IUnpublishMenuUseCase {
    execute(
        input: UnpublishMenuInput
    ): Promise<Result<NavigationMenuWriteResult, IUnpublishMenuError>>;
}

export const UnpublishMenuUseCase = createAbstraction<IUnpublishMenuUseCase>(
    "NavigationMenus/UnpublishMenuUseCase"
);

export namespace UnpublishMenuUseCase {
    export type Interface = IUnpublishMenuUseCase;
    export type Input = UnpublishMenuInput;
    export type Error = IUnpublishMenuError;
}

export interface UnpublishMenuRepositoryInput {
    revisionId: string;
}

type IUnpublishMenuRepositoryError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IUnpublishMenuRepository {
    execute(
        input: UnpublishMenuRepositoryInput
    ): Promise<Result<NavigationMenu, IUnpublishMenuRepositoryError>>;
}

export const UnpublishMenuRepository = createAbstraction<IUnpublishMenuRepository>(
    "NavigationMenus/UnpublishMenuRepository"
);

export namespace UnpublishMenuRepository {
    export type Interface = IUnpublishMenuRepository;
    export type Input = UnpublishMenuRepositoryInput;
    export type Error = IUnpublishMenuRepositoryError;
}

export interface NavigationMenuAfterUnpublishPayload {
    menu: NavigationMenu;
}

/** Hook into the menu lifecycle after a menu is unpublished. */
export const NavigationMenuAfterUnpublishEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterUnpublishPayload>>
>("NavigationMenus/NavigationMenuAfterUnpublishEventHandler");

export namespace NavigationMenuAfterUnpublishEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterUnpublishPayload>>;
    export type Event = DomainEvent<NavigationMenuAfterUnpublishPayload>;
}
