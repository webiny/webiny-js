import { createAbstraction, type Result } from "@webiny/feature/api";
import type { DomainEvent, IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

export interface CreateMenuInput {
    title: string;
    slug: string;
    language?: string;
    tree?: NavigationMenuNode[];
}

type ICreateMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuSlugTakenError
    | NavigationMenuPersistenceError;

export interface ICreateMenuUseCase {
    execute(input: CreateMenuInput): Promise<Result<NavigationMenuWriteResult, ICreateMenuError>>;
}

export const CreateMenuUseCase = createAbstraction<ICreateMenuUseCase>(
    "NavigationMenus/CreateMenuUseCase"
);

export namespace CreateMenuUseCase {
    export type Interface = ICreateMenuUseCase;
    export type Input = CreateMenuInput;
    export type Error = ICreateMenuError;
}

export interface CreateMenuRepositoryInput {
    /** Must match the CMS entry id pattern; generated when absent. */
    id?: string;
    title: string;
    language?: string;
    tree: NavigationMenuNode[];
    settings?: Record<string, unknown>;
}

export interface ICreateMenuRepository {
    execute(
        input: CreateMenuRepositoryInput
    ): Promise<Result<NavigationMenu, NavigationMenuPersistenceError>>;
}

export const CreateMenuRepository = createAbstraction<ICreateMenuRepository>(
    "NavigationMenus/CreateMenuRepository"
);

export namespace CreateMenuRepository {
    export type Interface = ICreateMenuRepository;
    export type Input = CreateMenuRepositoryInput;
}

export interface NavigationMenuAfterCreatePayload {
    menu: NavigationMenu;
    group: NavigationMenuGroup;
}

/** Hook into the menu lifecycle after a menu is created. */
export const NavigationMenuAfterCreateEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuAfterCreatePayload>>
>("NavigationMenus/NavigationMenuAfterCreateEventHandler");

export namespace NavigationMenuAfterCreateEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuAfterCreatePayload>>;
    export type Event = DomainEvent<NavigationMenuAfterCreatePayload>;
}
