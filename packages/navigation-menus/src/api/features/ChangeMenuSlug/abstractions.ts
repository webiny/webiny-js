import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import type { IEventHandler } from "@webiny/api-core/features/eventPublisher/index.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuDuplicatingError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSlugLockedError } from "~/api/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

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
