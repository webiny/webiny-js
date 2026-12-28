import { createAbstraction } from "@webiny/feature/api";
import type { INavigationSettingsField } from "./types.js";
import type { NavigationSettingsFieldIssue } from "./types.js";
import type { NavigationSettingsFieldPlaceholder } from "./types.js";
import type { NavigationSettingsFieldPlaceholdersInput } from "./types.js";
import type { NavigationSettingsFieldPreview } from "./types.js";
import type { NavigationSettingsFieldPreviewInput } from "./types.js";
import type { NavigationSettingsFieldValidateInput } from "./types.js";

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
