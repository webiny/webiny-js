import { createAbstraction } from "@webiny/feature/admin";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface UrlTemplateInputInit {
    settingKey: string;
    value: string;
    /** `null`: no preview (the placeholders load without context). */
    context: Record<string, unknown> | null;
    /** True on read-only and inherited rows: no placeholder row, no preview. */
    readOnly: boolean;
    onChange(value: string): void;
}

export interface UrlTemplateInputVm {
    value: string;
    readOnly: boolean;
    /** The focus is in the input or its placeholder row; the preview warnings show only then. */
    focused: boolean;
    /** The inline placeholder row shows: focused or the full menu open, and not read only. */
    showPlaceholders: boolean;
    menuOpen: boolean;
    placeholders: SettingPlaceholder[];
    /** The first placeholders in endpoint order, shown as buttons in the row. */
    quickPlaceholders: SettingPlaceholder[];
    placeholdersLoading: boolean;
    placeholdersError: string | null;
    previewLoading: boolean;
    previewUrl: string | null;
    previewMessage: string | null;
    /** "Preview: <url>", or the message of a preview without a URL; `null` without a result. */
    previewLine: string | null;
    previewWarnings: string[];
}

export interface IUrlTemplateInputPresenter {
    readonly vm: UrlTemplateInputVm;
    /**
     * Again with another `context`, or with `readOnly`, resets the preview to idle (no request).
     */
    init(input: UrlTemplateInputInit): void;
    /**
     * Focus entered the input: loads the placeholders (once per key and context) and previews a
     * new, non-empty value when there is a context. Not read only.
     */
    focus(): void;
    /**
     * Focus left the input and its placeholder row. During a pointer press the row stays until the
     * press and its click are over, so nothing below the field moves under the pointer.
     */
    blur(): void;
    /** A pointer press started anywhere on the page. */
    pointerDown(): void;
    /** The pointer press ended; a blur during the press ends the focus visit on the next tick. */
    pointerUp(): void;
    /** The full placeholder menu opened or closed; opening loads the placeholders. */
    setMenuOpen(open: boolean): void;
    /** Loads the placeholders on the first open for the current key and context. */
    openPlaceholders(): void;
    insert(key: string): void;
    /** Reports the change; while focused, the preview re-runs 600 ms after the last change. */
    setValue(value: string): void;
    dispose(): void;
}

export const UrlTemplateInputPresenter = createAbstraction<IUrlTemplateInputPresenter>(
    "NavigationMenus/UrlTemplateInputPresenter"
);

export namespace UrlTemplateInputPresenter {
    export type Interface = IUrlTemplateInputPresenter;
}
