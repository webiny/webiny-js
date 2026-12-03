import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    NavigationSettingsLevel,
    NavigationSettingsLevelValues
} from "@webiny/api-core/features/navigationMenus/index.js";
import type { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

export interface GetMenuEffectiveSettingsInput {
    menuId: string;
    /** "latest" (default), "published", or a revision id. */
    revision?: "latest" | "published" | string;
}

export interface EffectiveSettingValue {
    key: string;
    value: unknown;
    source: NavigationSettingsLevel;
}

export interface MenuEffectiveSettings {
    /** Winner per key, sorted by key. */
    values: EffectiveSettingValue[];
    /** Every level's valid values, most specific first. */
    levels: NavigationSettingsLevelValues[];
}

type IGetMenuEffectiveSettingsError = GetMenuUseCase.Error | NavigationMenuPersistenceError;

export interface IGetMenuEffectiveSettingsUseCase {
    execute(
        input: GetMenuEffectiveSettingsInput
    ): Promise<Result<MenuEffectiveSettings, IGetMenuEffectiveSettingsError>>;
}

export const GetMenuEffectiveSettingsUseCase = createAbstraction<IGetMenuEffectiveSettingsUseCase>(
    "NavigationMenus/GetMenuEffectiveSettingsUseCase"
);

export namespace GetMenuEffectiveSettingsUseCase {
    export type Interface = IGetMenuEffectiveSettingsUseCase;
    export type Input = GetMenuEffectiveSettingsInput;
    export type Output = MenuEffectiveSettings;
    export type Error = IGetMenuEffectiveSettingsError;
}
