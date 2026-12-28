import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSlugTakenError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface DuplicateMenuGroupInput {
    menuId: string;
    slug: string;
    title: string;
}

type IDuplicateMenuGroupError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuSlugTakenError
    | NavigationMenuPersistenceError;

export interface IDuplicateMenuGroupUseCase {
    execute(
        input: DuplicateMenuGroupInput
    ): Promise<Result<NavigationMenuGroup, IDuplicateMenuGroupError>>;
}

export const DuplicateMenuGroupUseCase = createAbstraction<IDuplicateMenuGroupUseCase>(
    "NavigationMenus/DuplicateMenuGroupUseCase"
);

export namespace DuplicateMenuGroupUseCase {
    export type Interface = IDuplicateMenuGroupUseCase;
    export type Input = DuplicateMenuGroupInput;
    export type Error = IDuplicateMenuGroupError;
}
