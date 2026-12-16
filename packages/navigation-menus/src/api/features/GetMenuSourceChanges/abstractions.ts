import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuSourceChange } from "~/api/domain/MenuSourceChanges.js";
import type { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IGetMenuSourceChangesError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuPersistenceError;

export interface IGetMenuSourceChangesUseCase {
    /** What changed in the group's published root since the copy's last sync; `[]` when nothing is published. */
    execute(menuId: string): Promise<Result<MenuSourceChange[], IGetMenuSourceChangesError>>;
}

export const GetMenuSourceChangesUseCase = createAbstraction<IGetMenuSourceChangesUseCase>(
    "NavigationMenus/GetMenuSourceChangesUseCase"
);

export namespace GetMenuSourceChangesUseCase {
    export type Interface = IGetMenuSourceChangesUseCase;
    export type Output = MenuSourceChange[];
    export type Error = IGetMenuSourceChangesError;
}
