import type { SettingPlaceholderWarning } from "./SettingPlaceholder.js";

export interface SettingPreview {
    url: string | null;
    reason: string | null;
    placeholder: string | null;
    errors: string[];
    warnings: SettingPlaceholderWarning[];
}
