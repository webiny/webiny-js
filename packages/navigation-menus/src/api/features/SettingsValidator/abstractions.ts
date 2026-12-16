import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationSettingsLevel } from "~/api/contracts/index.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";

export interface SettingsValidatorMap {
    /** Caller's id for this map, echoed in the output. */
    ref: string;
    level: NavigationSettingsLevel;
    language?: string;
    /** Node level only. */
    node?: NavigationMenuNode;
    /** Null-valued keys already dropped by the caller. */
    values: NavigationSettingsValues;
    /** As stored before the write ({} when none). */
    previous: NavigationSettingsValues;
}

export interface SettingsKeyIssue {
    ref: string;
    key: string;
    code: "invalidSettingKey" | "unknownSetting" | "invalidSetting";
    message: string;
}

export interface SettingsKeyWarning {
    ref: string;
    key: string;
    code: string;
    message: string;
}

export interface SettingsValidatorOutput {
    issues: SettingsKeyIssue[];
    warnings: SettingsKeyWarning[];
}

export interface ISettingsValidator {
    execute(maps: SettingsValidatorMap[]): Promise<SettingsValidatorOutput>;
}

export const SettingsValidator = createAbstraction<ISettingsValidator>(
    "NavigationMenus/SettingsValidator"
);

export namespace SettingsValidator {
    export type Interface = ISettingsValidator;
    export type Map = SettingsValidatorMap;
    export type Issue = SettingsKeyIssue;
    export type Warning = SettingsKeyWarning;
    export type Output = SettingsValidatorOutput;
}
