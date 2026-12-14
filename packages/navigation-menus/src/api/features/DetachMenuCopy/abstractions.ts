import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuDuplicatingError } from "~/api/domain/errors.js";
import type { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface DetachMenuCopyInput {
    menuId: string;
    slug: string;
}

type IDetachMenuCopyError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuDuplicatingError
    | NavigationMenuSlugTakenError
    | NavigationMenuPersistenceError;

export interface IDetachMenuCopyUseCase {
    /** Moves a copy into its own group with a new slug; the copy becomes a root. */
    execute(input: DetachMenuCopyInput): Promise<Result<NavigationMenuGroup, IDetachMenuCopyError>>;
}

export const DetachMenuCopyUseCase = createAbstraction<IDetachMenuCopyUseCase>(
    "NavigationMenus/DetachMenuCopyUseCase"
);

export namespace DetachMenuCopyUseCase {
    export type Interface = IDetachMenuCopyUseCase;
    export type Input = DetachMenuCopyInput;
    export type Error = IDetachMenuCopyError;
}
