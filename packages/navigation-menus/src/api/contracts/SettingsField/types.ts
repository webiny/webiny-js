import type { ZodType } from "zod";
import type { NavigationMenuNode } from "~/api/contracts/NodeType/types.js";
import type { UrlTemplateKey } from "~/api/contracts/urlTemplate/types.js";
import type { UrlTemplateWarning } from "~/api/contracts/urlTemplate/types.js";

export type NavigationSettingsLevel = "node" | "menu" | "language" | "global";

export interface NavigationSettingsFieldValidateInput {
    key: string;
    // Already passed `schema`.
    value: unknown;
    level: NavigationSettingsLevel;
    language?: string;
    node?: NavigationMenuNode;
}

export interface NavigationSettingsFieldIssue {
    index: number;
    severity: "error" | "warning";
    // Only warnings reach the admin with this code: errors are reported as `invalidSetting`.
    code: string;
    message: string;
}

export interface NavigationSettingsFieldPlaceholder extends UrlTemplateKey {
    label: string;
}

export interface NavigationSettingsFieldPlaceholdersInput {
    key: string;
    context: Record<string, unknown>;
}

export interface NavigationSettingsFieldPreviewInput {
    key: string;
    value: string;
    context: Record<string, unknown>;
}

export interface NavigationSettingsFieldPreview {
    url?: string;
    reason?: string;
    placeholder?: string;
    errors: string[];
    warnings: UrlTemplateWarning[];
}

export interface INavigationSettingsField {
    readonly key: string;
    readonly label: string;
    readonly group: string;
    readonly description?: string;
    readonly schema: ZodType;
    // Called at most once per save, with every changed key of this field.
    validate?(
        inputs: NavigationSettingsFieldValidateInput[]
    ): Promise<NavigationSettingsFieldIssue[]>;
    // May throw; the resolver maps a throw to an error response.
    placeholders?(
        input: NavigationSettingsFieldPlaceholdersInput
    ): Promise<NavigationSettingsFieldPlaceholder[]>;
    // May throw; the resolver maps a throw to an error response.
    preview?(input: NavigationSettingsFieldPreviewInput): Promise<NavigationSettingsFieldPreview>;
}

export interface NavigationOverridableSetting {
    overrideKey: string;
    settingKey: string;
}

export interface NavigationSettingsLevelValues {
    level: NavigationSettingsLevel;
    values: Record<string, unknown>;
}

export interface NavigationResolvedSettings {
    // Most specific first.
    levels: NavigationSettingsLevelValues[];
    value(key: string): unknown;
    source(key: string): NavigationSettingsLevel | undefined;
}
