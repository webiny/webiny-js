import type { SettingsLevelValues } from "./SettingsLevelValues.js";

const LANGUAGE_PREFIX = "language:";

export class SettingsScopeId {
    static readonly GLOBAL = "global";

    static language(code: string): string {
        return `${LANGUAGE_PREFIX}${code}`;
    }

    static languageCode(id: string): string | null {
        return id.startsWith(LANGUAGE_PREFIX) ? id.slice(LANGUAGE_PREFIX.length) : null;
    }

    static fromLevel(level: SettingsLevelValues): string | null {
        if (level.level === "global") {
            return SettingsScopeId.GLOBAL;
        }
        if (level.level === "language" && level.language !== null) {
            return SettingsScopeId.language(level.language);
        }
        return null;
    }
}
