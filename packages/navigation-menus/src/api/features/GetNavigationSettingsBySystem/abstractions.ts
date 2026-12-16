import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

type IGetNavigationSettingsBySystemError = NavigationMenuPersistenceError;

export interface IGetNavigationSettingsBySystemUseCase {
    /** Internal: no permission check. For callers that resolve the settings cascade. */
    execute(): Promise<Result<NavigationSettings, IGetNavigationSettingsBySystemError>>;
}

export const GetNavigationSettingsBySystemUseCase =
    createAbstraction<IGetNavigationSettingsBySystemUseCase>(
        "NavigationMenus/GetNavigationSettingsBySystemUseCase"
    );

export namespace GetNavigationSettingsBySystemUseCase {
    export type Interface = IGetNavigationSettingsBySystemUseCase;
    export type Output = NavigationSettings;
    export type Error = IGetNavigationSettingsBySystemError;
}
