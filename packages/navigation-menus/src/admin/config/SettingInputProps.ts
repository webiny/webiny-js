import type React from "react";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

export interface SettingInputProps {
    settingKey: string;
    label: React.ReactNode;
    description: string | null;
    value: unknown;
    error: string | null;
    /**
     * The value cannot be changed: no permission, saving, or an inherited value. The input MUST
     * NOT call `onChange` while it is true. It is true on every inherited row, so an input that
     * ignores `inherited` still cannot change an inherited value.
     */
    readOnly: boolean;
    /**
     * Shows the inherited value. The input MUST render it read only, with the secondary look rather
     * than the disabled one (`disabled={readOnly && !inherited}`).
     */
    inherited: boolean;
    /**
     * The line under the input: the inherited value, the set / reset action and the source chain.
     * The input MUST render it under the control, or the row loses its set / reset action.
     */
    note: React.ReactNode;
    context: Record<string, unknown> | null;
    /**
     * The effective base URL of the field's scope (site-wide, overridden by the language, menu or
     * node cascade), for a preview of the whole URL; null without one.
     */
    baseUrl: string | null;
    /** The effective trailing-slash mode of the field's scope, for the preview; null without one. */
    trailingSlash?: TrailingSlashMode | null;
    onChange(value: unknown): void;
}
