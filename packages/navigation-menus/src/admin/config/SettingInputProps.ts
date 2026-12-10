import type React from "react";

export interface SettingInputProps {
    settingKey: string;
    label: React.ReactNode;
    description: string | null;
    value: unknown;
    error: string | null;
    /** Really disabled: no permission or saving. */
    readOnly: boolean;
    /** Shows the inherited value: read only with the secondary look, not the disabled one. */
    inherited: boolean;
    /** The line under the input: the inherited value, the set / reset action. */
    note: React.ReactNode;
    context: Record<string, unknown> | null;
    onChange(value: unknown): void;
}
