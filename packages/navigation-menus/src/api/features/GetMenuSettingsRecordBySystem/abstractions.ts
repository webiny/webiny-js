import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuSettingsRecordBySystemInput {
    menuId: string;
}

type IGetMenuSettingsRecordBySystemError = NavigationMenuPersistenceError;

export interface IGetMenuSettingsRecordBySystemUseCase {
    /** Internal: no permission check. Null when the menu has no settings record. */
    execute(
        input: GetMenuSettingsRecordBySystemInput
    ): Promise<Result<NavigationMenuSettingsRecord | null, IGetMenuSettingsRecordBySystemError>>;
}

export const GetMenuSettingsRecordBySystemUseCase =
    createAbstraction<IGetMenuSettingsRecordBySystemUseCase>(
        "NavigationMenus/GetMenuSettingsRecordBySystemUseCase"
    );

export namespace GetMenuSettingsRecordBySystemUseCase {
    export type Interface = IGetMenuSettingsRecordBySystemUseCase;
    export type Input = GetMenuSettingsRecordBySystemInput;
    export type Output = NavigationMenuSettingsRecord | null;
    export type Error = IGetMenuSettingsRecordBySystemError;
}
