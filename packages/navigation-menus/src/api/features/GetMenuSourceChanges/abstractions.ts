import { createAbstraction, type Result } from "@webiny/feature/api";
import type { MenuSourceChange } from "~/api/domain/diffSourceChanges.js";
import type {
    NavigationMenuNotACopyError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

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
