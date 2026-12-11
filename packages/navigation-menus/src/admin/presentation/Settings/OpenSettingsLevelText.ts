import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";

const LANGUAGE_TEXT = "language";

/**
 * The text of the "Why this value?" link to a level's settings. A language without a name is
 * labelled with its code, so the link says "language" instead of the code.
 */
export class OpenSettingsLevelText {
    private constructor(private readonly label: string) {}

    /** `label`: the level's label, as `levelLabel` gives it. */
    static from(level: SettingsLevelValues, label: string): OpenSettingsLevelText {
        if (level.level === "language" && label === level.language) {
            return new OpenSettingsLevelText(LANGUAGE_TEXT);
        }
        return new OpenSettingsLevelText(label);
    }

    get text(): string {
        return `Open ${this.label} settings`;
    }
}
