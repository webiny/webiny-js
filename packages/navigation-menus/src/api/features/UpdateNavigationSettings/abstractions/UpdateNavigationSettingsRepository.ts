import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IUpdateNavigationSettingsRepository {
    /** Writes the whole settings, creating the singleton entry when missing. */
    execute(
        settings: NavigationSettings
    ): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>>;
}

export const UpdateNavigationSettingsRepository =
    createAbstraction<IUpdateNavigationSettingsRepository>(
        "NavigationMenus/UpdateNavigationSettingsRepository"
    );

export namespace UpdateNavigationSettingsRepository {
    export type Interface = IUpdateNavigationSettingsRepository;
}
