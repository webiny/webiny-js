import { createAbstraction } from "@webiny/feature/admin";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface UrlTemplateInputInit {
    settingKey: string;
    value: string;
    /** `null`: no preview (the placeholders load without context). */
    context: Record<string, unknown> | null;
    readOnly: boolean;
    onChange(value: string): void;
}

export interface UrlTemplateInputVm {
    value: string;
    readOnly: boolean;
    placeholders: SettingPlaceholder[];
    placeholdersLoading: boolean;
    placeholdersError: string | null;
    canPreview: boolean;
    previewLoading: boolean;
    previewUrl: string | null;
    previewMessage: string | null;
    previewWarnings: string[];
}

export interface IUrlTemplateInputPresenter {
    readonly vm: UrlTemplateInputVm;
    /** Again with another `context` resets the preview to idle (no request). */
    init(input: UrlTemplateInputInit): void;
    /** Loads the placeholders on the first open for the current key and context. */
    openPlaceholders(): void;
    insert(key: string): void;
    preview(): void;
    setValue(value: string): void;
    dispose(): void;
}

export const UrlTemplateInputPresenter = createAbstraction<IUrlTemplateInputPresenter>(
    "NavigationMenus/UrlTemplateInputPresenter"
);

export namespace UrlTemplateInputPresenter {
    export type Interface = IUrlTemplateInputPresenter;
}
