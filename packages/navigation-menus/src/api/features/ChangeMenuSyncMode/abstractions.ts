import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationMenuSettingsRecord,
    NavigationMenuSyncMode
} from "~/api/domain/NavigationMenuSettingsRecord.js";
import type {
    NavigationMenuNotACopyError,
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError,
    NavigationMenuPersistenceError,
    NavigationMenuValidationError
} from "~/api/domain/errors.js";

export interface ChangeMenuSyncModeInput {
    menuId: string;
    syncMode: NavigationMenuSyncMode;
}

type IChangeMenuSyncModeError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationMenuNotFoundError
    | NavigationMenuNotACopyError
    | NavigationMenuPersistenceError;

export interface IChangeMenuSyncModeUseCase {
    execute(
        input: ChangeMenuSyncModeInput
    ): Promise<Result<NavigationMenuSettingsRecord, IChangeMenuSyncModeError>>;
}

export const ChangeMenuSyncModeUseCase = createAbstraction<IChangeMenuSyncModeUseCase>(
    "NavigationMenus/ChangeMenuSyncModeUseCase"
);

export namespace ChangeMenuSyncModeUseCase {
    export type Interface = IChangeMenuSyncModeUseCase;
    export type Input = ChangeMenuSyncModeInput;
    export type Error = IChangeMenuSyncModeError;
}
