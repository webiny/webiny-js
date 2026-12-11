import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";

/** The warnings of a saved settings update by scope and key; only site-wide and language ones. */
export class SettingsSaveWarnings {
    readonly byScope: Record<string, Record<string, string[]>> = {};

    private constructor(warnings: SettingsWarning[]) {
        for (const warning of warnings) {
            const scopeId = SettingsSaveWarnings.scopeOf(warning);
            if (scopeId === null) {
                continue;
            }
            const byKey = this.byScope[scopeId] ?? {};
            byKey[warning.key] = [...(byKey[warning.key] ?? []), warning.message];
            this.byScope[scopeId] = byKey;
        }
    }

    static from(warnings: SettingsWarning[]): SettingsSaveWarnings {
        return new SettingsSaveWarnings(warnings);
    }

    private static scopeOf(warning: SettingsWarning): string | null {
        if (warning.level === "global") {
            return SettingsScopeId.GLOBAL;
        }
        if (warning.level === "language" && warning.language) {
            return SettingsScopeId.language(warning.language);
        }
        return null;
    }
}
