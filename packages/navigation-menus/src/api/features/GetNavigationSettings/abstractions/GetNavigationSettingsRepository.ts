import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface IGetNavigationSettingsRepository {
    /** No permission check: used by the settings cascade callers. Never writes. */
    execute(): Promise<Result<NavigationSettings, NavigationMenuPersistenceError>>;
}

export const GetNavigationSettingsRepository = createAbstraction<IGetNavigationSettingsRepository>(
    "NavigationMenus/GetNavigationSettingsRepository"
);

export namespace GetNavigationSettingsRepository {
    export type Interface = IGetNavigationSettingsRepository;
}
