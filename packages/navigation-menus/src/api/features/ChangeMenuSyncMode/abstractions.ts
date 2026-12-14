import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuNotACopyError } from "~/api/domain/errors.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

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
