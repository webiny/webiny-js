import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuWriteResult } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface RestoreMenuNodesInput {
    menuId: string;
    nodeIds: string[];
    token: MenuEditToken;
}

type IRestoreMenuNodesError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuStaleError
    | NavigationMenuChangedError
    | NavigationMenuPersistenceError;

export interface IRestoreMenuNodesUseCase {
    /**
     * Flags the given tombstones restore pending, so the next sync adds the source nodes back.
     * Tombstones already flagged are left as they are; with only those, nothing is written.
     */
    execute(
        input: RestoreMenuNodesInput
    ): Promise<Result<NavigationMenuWriteResult, IRestoreMenuNodesError>>;
}

export const RestoreMenuNodesUseCase = createAbstraction<IRestoreMenuNodesUseCase>(
    "NavigationMenus/RestoreMenuNodesUseCase"
);

export namespace RestoreMenuNodesUseCase {
    export type Interface = IRestoreMenuNodesUseCase;
    export type Input = RestoreMenuNodesInput;
    export type Error = IRestoreMenuNodesError;
}
