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

export type PublishMenuOrigin = "editor" | "system";

export interface PublishMenuInput {
    /** `<menuId>#<version>`. */
    revisionId: string;
    /** Required for the "editor" origin; ignored for "system". */
    token?: MenuEditToken;
    /** Defaults to "editor". */
    origin?: PublishMenuOrigin;
}

type IPublishMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IPublishMenuUseCase {
    execute(input: PublishMenuInput): Promise<Result<NavigationMenuWriteResult, IPublishMenuError>>;
}

export const PublishMenuUseCase = createAbstraction<IPublishMenuUseCase>(
    "NavigationMenus/PublishMenuUseCase"
);

export namespace PublishMenuUseCase {
    export type Interface = IPublishMenuUseCase;
    export type Input = PublishMenuInput;
    export type Error = IPublishMenuError;
}

export interface PublishMenuRepositoryInput {
    revisionId: string;
}

type IPublishMenuRepositoryError = NavigationMenuNotFoundError | NavigationMenuPersistenceError;

export interface IPublishMenuRepository {
    /** Publishes the revision; a previously published revision becomes unpublished. */
    execute(
        input: PublishMenuRepositoryInput
    ): Promise<Result<NavigationMenu, IPublishMenuRepositoryError>>;
}

export const PublishMenuRepository = createAbstraction<IPublishMenuRepository>(
    "NavigationMenus/PublishMenuRepository"
);

export namespace PublishMenuRepository {
    export type Interface = IPublishMenuRepository;
    export type Input = PublishMenuRepositoryInput;
    export type Error = IPublishMenuRepositoryError;
}

export interface NavigationMenuAfterPublishPayload {
    menu: NavigationMenu;
    origin: PublishMenuOrigin;
    /** The published revision was not the latest one. */
    isRollback: boolean;
}

/** Hook into the menu lifecycle after a menu revision is published. */
export const NavigationMenuAfterPublishEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterPublishPayload>>
>("NavigationMenus/NavigationMenuAfterPublishEventHandler");

export namespace NavigationMenuAfterPublishEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterPublishPayload>>;
    export type Event = DomainEvent<NavigationMenuAfterPublishPayload>;
}
