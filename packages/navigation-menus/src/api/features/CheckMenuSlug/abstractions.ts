import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface MenuSlugOwner {
    groupId: string;
    rootMenuId: string;
    title: string;
}

export interface MenuSlugCheck {
    available: boolean;
    takenBy?: MenuSlugOwner;
}

export interface CheckMenuSlugInput {
    slug: string;
    /** The slug of this group itself counts as available. */
    groupId?: string;
}

type ICheckMenuSlugError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuPersistenceError;

export interface ICheckMenuSlugUseCase {
    execute(input: CheckMenuSlugInput): Promise<Result<MenuSlugCheck, ICheckMenuSlugError>>;
}

export const CheckMenuSlugUseCase = createAbstraction<ICheckMenuSlugUseCase>(
    "NavigationMenus/CheckMenuSlugUseCase"
);

export namespace CheckMenuSlugUseCase {
    export type Interface = ICheckMenuSlugUseCase;
    export type Input = CheckMenuSlugInput;
    export type Output = MenuSlugCheck;
    export type Error = ICheckMenuSlugError;
}
