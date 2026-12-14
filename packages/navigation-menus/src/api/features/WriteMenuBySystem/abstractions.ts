import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { MenuWriteBase } from "~/api/domain/MenuWriteBase.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

export interface SystemMenuWriteContent {
    tree: NavigationMenuNode[];
    base: MenuWriteBase;
}

export interface WriteMenuBySystemInput {
    menuId: string;
    systemStamp: string;
    /** Without content (adopt) only the stamp is written over the latest revision. */
    content?: SystemMenuWriteContent;
}

type IWriteMenuBySystemError =
    | NavigationMenuValidationError
    | NavigationMenuChangedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IWriteMenuBySystemUseCase {
    /** Internal: no permission check, no event, no settings-record write. */
    execute(
        input: WriteMenuBySystemInput
    ): Promise<Result<NavigationMenu, IWriteMenuBySystemError>>;
}

export const WriteMenuBySystemUseCase = createAbstraction<IWriteMenuBySystemUseCase>(
    "NavigationMenus/WriteMenuBySystemUseCase"
);

export namespace WriteMenuBySystemUseCase {
    export type Interface = IWriteMenuBySystemUseCase;
    export type Input = WriteMenuBySystemInput;
    export type Error = IWriteMenuBySystemError;
}
