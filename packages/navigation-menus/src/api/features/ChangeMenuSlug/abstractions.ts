import { createAbstraction, type Result } from "@webiny/feature/api";
import type { DomainEvent, IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuDuplicatingError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuSlugLockedError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

export interface ChangeMenuSlugInput {
    groupId: string;
    slug: string;
}

type IChangeMenuSlugError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuSlugLockedError
    | NavigationMenuDuplicatingError
    | NavigationMenuSlugTakenError
    | NavigationMenuPersistenceError;

export interface IChangeMenuSlugUseCase {
    execute(input: ChangeMenuSlugInput): Promise<Result<NavigationMenuGroup, IChangeMenuSlugError>>;
}

export const ChangeMenuSlugUseCase = createAbstraction<IChangeMenuSlugUseCase>(
    "NavigationMenus/ChangeMenuSlugUseCase"
);

export namespace ChangeMenuSlugUseCase {
    export type Interface = IChangeMenuSlugUseCase;
    export type Input = ChangeMenuSlugInput;
    export type Error = IChangeMenuSlugError;
}

export interface NavigationMenuGroupAfterSlugChangePayload {
    groupId: string;
    slug: string;
    previousSlug: string;
}

/** Hook into the menu lifecycle after the slug of a menu group changed. */
export const NavigationMenuGroupAfterSlugChangeEventHandler = createAbstraction<
    IEventHandler<DomainEvent<NavigationMenuGroupAfterSlugChangePayload>>
>("NavigationMenus/NavigationMenuGroupAfterSlugChangeEventHandler");

export namespace NavigationMenuGroupAfterSlugChangeEventHandler {
    export type Interface = IEventHandler<DomainEvent<NavigationMenuGroupAfterSlugChangePayload>>;
    export type Event = DomainEvent<NavigationMenuGroupAfterSlugChangePayload>;
}
