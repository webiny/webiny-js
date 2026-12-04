import { createAbstraction, type Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type {
    NavigationMenuChangedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

/** The latest revision the tree was computed from. */
export interface MenuWriteBase {
    revisionId: string;
    savedOn: string;
}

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

type IWriteMenuBySystemRepositoryError =
    | NavigationMenuChangedError
    | NavigationMenuNotFoundError
    | NavigationMenuPersistenceError;

export interface IWriteMenuBySystemRepository {
    execute(
        input: WriteMenuBySystemInput
    ): Promise<Result<NavigationMenu, IWriteMenuBySystemRepositoryError>>;
}

export const WriteMenuBySystemRepository = createAbstraction<IWriteMenuBySystemRepository>(
    "NavigationMenus/WriteMenuBySystemRepository"
);

export namespace WriteMenuBySystemRepository {
    export type Interface = IWriteMenuBySystemRepository;
    export type Input = WriteMenuBySystemInput;
    export type Error = IWriteMenuBySystemRepositoryError;
}
