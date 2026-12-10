import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type {
    NavigationMenuDuplicatingError,
    NavigationMenuNotACopyError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuSlugTakenError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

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
