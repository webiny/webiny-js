import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuNotACopyError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

type ISyncMenuCopyError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuPersistenceError;

export interface ISyncMenuCopyUseCase {
    /** Requests a forced sync of the copy from its source on the next build. */
    execute(menuId: string): Promise<Result<void, ISyncMenuCopyError>>;
}

export const SyncMenuCopyUseCase = createAbstraction<ISyncMenuCopyUseCase>(
    "NavigationMenus/SyncMenuCopyUseCase"
);

export namespace SyncMenuCopyUseCase {
    export type Interface = ISyncMenuCopyUseCase;
    export type Error = ISyncMenuCopyError;
}
