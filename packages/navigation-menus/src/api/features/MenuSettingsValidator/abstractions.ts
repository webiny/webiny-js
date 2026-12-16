import { createAbstraction } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";

export interface MenuSettingsValidatorInput {
    /** `undefined` = not sent; `null` clears the menu settings. */
    settings?: NavigationSettingsValues | null;
    previousSettings: NavigationSettingsValues;
    /** `undefined` = not sent; only shape-valid trees reach here. */
    tree?: NavigationMenuNode[];
    previousTree: NavigationMenuNode[];
}

export interface MenuSettingsValidatorOutput {
    /** Cleaned (null keys dropped); `null` passes through as "clear". */
    settings?: NavigationSettingsValues | null;
    /** Overrides cleaned of null keys. */
    tree?: NavigationMenuNode[];
    issues: NavigationMenuValidationIssue[];
    warnings: NavigationSettingsWarning[];
}

export interface IMenuSettingsValidator {
    execute(input: MenuSettingsValidatorInput): Promise<MenuSettingsValidatorOutput>;
}

export const MenuSettingsValidator = createAbstraction<IMenuSettingsValidator>(
    "NavigationMenus/MenuSettingsValidator"
);

export namespace MenuSettingsValidator {
    export type Interface = IMenuSettingsValidator;
    export type Input = MenuSettingsValidatorInput;
    export type Output = MenuSettingsValidatorOutput;
}
