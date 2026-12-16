import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface UpdateMenuInput {
    menuId: string;
    token: MenuEditToken;
    title?: string;
    tree?: NavigationMenuNode[];
    /** `null` clears the menu settings. */
    settings?: Record<string, unknown> | null;
}

type IUpdateMenuError =
    | NavigationMenuChangedError
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuStaleError
    | NavigationMenuPersistenceError;

export interface IUpdateMenuUseCase {
    execute(input: UpdateMenuInput): Promise<Result<NavigationMenuWriteResult, IUpdateMenuError>>;
}

export const UpdateMenuUseCase = createAbstraction<IUpdateMenuUseCase>(
    "NavigationMenus/UpdateMenuUseCase"
);

export namespace UpdateMenuUseCase {
    export type Interface = IUpdateMenuUseCase;
    export type Input = UpdateMenuInput;
    export type Error = IUpdateMenuError;
}
