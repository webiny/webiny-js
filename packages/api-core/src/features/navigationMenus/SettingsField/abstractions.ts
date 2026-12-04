import { createAbstraction } from "@webiny/feature/api";
import type {
    INavigationSettingsField,
    NavigationSettingsFieldIssue,
    NavigationSettingsFieldPlaceholder,
    NavigationSettingsFieldPlaceholdersInput,
    NavigationSettingsFieldPreview,
    NavigationSettingsFieldPreviewInput,
    NavigationSettingsFieldValidateInput
} from "./types.js";

export const NavigationSettingsField = createAbstraction<INavigationSettingsField>(
    "NavigationMenus/SettingsField"
);

export namespace NavigationSettingsField {
    export type Interface = INavigationSettingsField;
    export type ValidateInput = NavigationSettingsFieldValidateInput;
    export type Issue = NavigationSettingsFieldIssue;
    export type Placeholder = NavigationSettingsFieldPlaceholder;
    export type PlaceholdersInput = NavigationSettingsFieldPlaceholdersInput;
    export type Preview = NavigationSettingsFieldPreview;
    export type PreviewInput = NavigationSettingsFieldPreviewInput;
}
