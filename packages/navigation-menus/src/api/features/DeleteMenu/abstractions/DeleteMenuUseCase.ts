import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuHasCopiesError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IDeleteMenuError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuHasCopiesError
    | NavigationMenuPersistenceError;

export interface IDeleteMenuUseCase {
    execute(menuId: string): Promise<Result<void, IDeleteMenuError>>;
}

export const DeleteMenuUseCase = createAbstraction<IDeleteMenuUseCase>(
    "NavigationMenus/DeleteMenuUseCase"
);

export namespace DeleteMenuUseCase {
    export type Interface = IDeleteMenuUseCase;
    export type Error = IDeleteMenuError;
}
