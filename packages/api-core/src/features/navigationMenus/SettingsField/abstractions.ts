import { createAbstraction } from "@webiny/feature/api";
import type {
    INavigationSettingsField,
    NavigationSettingsFieldIssue,
    NavigationSettingsFieldValidateInput
} from "./types.js";

export const NavigationSettingsField = createAbstraction<INavigationSettingsField>(
    "NavigationMenus/SettingsField"
);

export namespace NavigationSettingsField {
    export type Interface = INavigationSettingsField;
    export type ValidateInput = NavigationSettingsFieldValidateInput;
    export type Issue = NavigationSettingsFieldIssue;
}
