import type React from "react";

export interface SettingInputProps {
    settingKey: string;
    label: React.ReactNode;
    description: string | null;
    value: unknown;
    error: string | null;
    readOnly: boolean;
    context: Record<string, unknown> | null;
    onChange(value: unknown): void;
}
