import type React from "react";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

export interface SettingInputProps {
    settingKey: string;
    label: React.ReactNode;
    description: string | null;
    value: unknown;
    error: string | null;
    // The input MUST NOT call `onChange` while true. It is true on every inherited row.
    readOnly: boolean;
    // Render read only with the secondary look, not disabled (`disabled={readOnly && !inherited}`).
    inherited: boolean;
    // The input MUST render it under the control, or the row loses its set / reset action.
    note: React.ReactNode;
    context: Record<string, unknown> | null;
    baseUrl: string | null;
    trailingSlash?: TrailingSlashMode | null;
    onChange(value: unknown): void;
}
