import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";
import type { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationSettingsStaleError } from "~/api/domain/errors.js";

export interface UpdateNavigationSettingsInput {
    /** The hash the client loaded. */
    hash: string;
    /** Replaces the whole global map; `null` clears it. */
    global?: NavigationSettingsValues | null;
    /** Per language: replaces its map; `null` removes the language. */
    languages?: Record<string, NavigationSettingsValues | null>;
}

export interface UpdateNavigationSettingsResult {
    settings: NavigationSettings;
    /** Hash after the write; the loaded hash when nothing changed. */
    hash: string;
    warnings: NavigationSettingsWarning[];
}

type IUpdateNavigationSettingsError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuValidationError
    | NavigationSettingsStaleError
    | NavigationMenuPersistenceError;

export interface IUpdateNavigationSettingsUseCase {
    execute(
        input: UpdateNavigationSettingsInput
    ): Promise<Result<UpdateNavigationSettingsResult, IUpdateNavigationSettingsError>>;
}

export const UpdateNavigationSettingsUseCase = createAbstraction<IUpdateNavigationSettingsUseCase>(
    "NavigationMenus/UpdateNavigationSettingsUseCase"
);

export namespace UpdateNavigationSettingsUseCase {
    export type Interface = IUpdateNavigationSettingsUseCase;
    export type Input = UpdateNavigationSettingsInput;
    export type Result = UpdateNavigationSettingsResult;
    export type Error = IUpdateNavigationSettingsError;
}
