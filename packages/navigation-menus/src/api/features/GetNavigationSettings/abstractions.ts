import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationSettings,
    NavigationSettingsState
} from "~/api/domain/NavigationSettings.js";
import type {
    NavigationMenuNotAuthorizedError,
    NavigationMenuPersistenceError
} from "~/api/domain/errors.js";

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

type IGetNavigationSettingsError =
    | NavigationMenuNotAuthorizedError
    | NavigationMenuPersistenceError;

export interface IGetNavigationSettingsUseCase {
    execute(): Promise<Result<NavigationSettingsState, IGetNavigationSettingsError>>;
}

export const GetNavigationSettingsUseCase = createAbstraction<IGetNavigationSettingsUseCase>(
    "NavigationMenus/GetNavigationSettingsUseCase"
);

export namespace GetNavigationSettingsUseCase {
    export type Interface = IGetNavigationSettingsUseCase;
    export type Error = IGetNavigationSettingsError;
}
