import { createAbstraction } from "@webiny/feature/admin";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

export interface UrlTemplateInputInit {
    settingKey: string;
    value: string;
    /** `null`: no preview (the placeholders load without context). */
    context: Record<string, unknown> | null;
    /** True on read-only and inherited rows: no placeholder row, no preview. */
    readOnly: boolean;
    /** The effective base URL of the field's scope, put before the previewed path; null: none. */
    baseUrl: string | null;
    /** The effective trailing-slash mode of the field's scope, applied to the preview; null: none. */
    trailingSlash: TrailingSlashMode | null;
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
    /** Up to five placeholders shown as buttons in the row, in the `QuickPlaceholders` order. */
    quickPlaceholders: SettingPlaceholder[];
    placeholdersLoading: boolean;
    placeholdersError: string | null;
    previewLoading: boolean;
    previewUrl: string | null;
    previewMessage: string | null;
    /** "Preview: <base URL>/<path>", or the message of a preview without a URL; `null` without a result. */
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
    /**
     * Replaces `start`..`end` of the value with the placeholder (a date one with `:date:YYYY`) and
     * returns the caret after it; `start === end === value.length` appends.
     */
    insert(key: string, start: number, end: number): number;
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
