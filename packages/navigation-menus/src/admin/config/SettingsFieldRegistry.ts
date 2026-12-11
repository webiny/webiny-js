import type React from "react";
import { matchesSettingsFieldKey } from "~/shared/settingsKeys.js";
import { TextSettingInput } from "~/admin/settingsFields/TextSettingInput.js";
import type { SettingsFieldConfig } from "./types.js";
import type { SettingInputProps } from "./SettingInputProps.js";
import type { SettingContextInput } from "./SettingContextInput.js";

export class SettingsFieldRegistry {
    private constructor(private readonly configs: SettingsFieldConfig[]) {}

    static from(configs: SettingsFieldConfig[]): SettingsFieldRegistry {
        return new SettingsFieldRegistry([...configs]);
    }

    /** An exact registration key wins, else the first wildcard key that matches. */
    find(key: string): SettingsFieldConfig | null {
        const exact = this.configs.find(config => config.key === key);
        if (exact) {
            return exact;
        }
        return this.configs.find(config => matchesSettingsFieldKey(config.key, key)) ?? null;
    }

    inputFor(key: string): React.ComponentType<SettingInputProps> {
        return this.find(key)?.input ?? TextSettingInput;
    }

    contextFor(input: SettingContextInput): Record<string, unknown> | null {
        return this.find(input.settingKey)?.previewContext?.(input) ?? null;
    }

    cascadeKeys(input: SettingContextInput): string[] {
        return this.find(input.settingKey)?.cascadeKeys?.(input) ?? [input.settingKey];
    }

    columnsFor(key: string): "half" | null {
        return this.find(key)?.columns ?? null;
    }

    valueLabelsFor(key: string): Record<string, string> | null {
        return this.find(key)?.valueLabels ?? null;
    }

    emptyValue(key: string): unknown {
        const config = this.find(key);
        return config && config.emptyValue !== undefined ? config.emptyValue : "";
    }
}
