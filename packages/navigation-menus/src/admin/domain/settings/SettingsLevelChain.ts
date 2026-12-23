import type { SettingsLevelValues } from "./SettingsLevelValues.js";
import type { ResolvedSetting } from "./ResolvedSetting.js";
import type { SettingChainEntry } from "./SettingChainEntry.js";

export class SettingsLevelChain {
    private constructor(private readonly levels: SettingsLevelValues[]) {}

    // Levels are most specific first.
    static from(levels: SettingsLevelValues[]): SettingsLevelChain {
        return new SettingsLevelChain([...levels]);
    }

    resolve(keys: string[]): ResolvedSetting | null {
        for (const level of this.levels) {
            const key = SettingsLevelChain.ownedKey(level, keys);
            if (key !== null) {
                return { key, value: level.values[key], level };
            }
        }
        return null;
    }

    entries(keys: string[]): SettingChainEntry[] {
        const winner = this.resolve(keys);
        return this.levels.map(level => {
            const key = SettingsLevelChain.ownedKey(level, keys);
            return {
                level,
                key,
                value: key === null ? undefined : level.values[key],
                used: winner !== null && winner.level === level
            };
        });
    }

    private static ownedKey(level: SettingsLevelValues, keys: string[]): string | null {
        const key = keys.find(candidate => Object.hasOwn(level.values, candidate));
        return key === undefined ? null : key;
    }
}
