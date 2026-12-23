import { createAbstraction } from "@webiny/feature/admin";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface UrlTemplateInputInit {
    settingKey: string;
    value: string;
    context: Record<string, unknown> | null;
    readOnly: boolean;
    baseUrl: string | null;
    trailingSlash: TrailingSlashMode | null;
    onChange(value: string): void;
}

export interface UrlTemplateInputVm {
    value: string;
    focused: boolean;
    showPlaceholders: boolean;
    menuOpen: boolean;
    placeholders: SettingPlaceholder[];
    quickPlaceholders: SettingPlaceholder[];
    placeholdersLoading: boolean;
    placeholdersError: string | null;
    previewLoading: boolean;
    previewLine: string | null;
    previewWarnings: string[];
}

export interface IUrlTemplateInputPresenter {
    readonly vm: UrlTemplateInputVm;
    init(input: UrlTemplateInputInit): void;
    focus(): void;
    blur(): void;
    pointerDown(): void;
    pointerUp(): void;
    setMenuOpen(open: boolean): void;
    openPlaceholders(): void;
    insert(key: string, start: number, end: number): number;
    setValue(value: string): void;
    dispose(): void;
}

export const UrlTemplateInputPresenter = createAbstraction<IUrlTemplateInputPresenter>(
    "NavigationMenus/UrlTemplateInputPresenter"
);

export namespace UrlTemplateInputPresenter {
    export type Interface = IUrlTemplateInputPresenter;
}
