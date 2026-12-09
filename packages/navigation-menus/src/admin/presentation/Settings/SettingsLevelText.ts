import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";

const SITE_WIDE_TEXT = "site-wide";
const THIS_MENU_TEXT = "this menu";
const THIS_NODE_TEXT = "this node";

/** The text of a settings level in the source tags and the "Why this value?" list (Decision 7). */
export class SettingsLevelText {
    private constructor(
        private readonly level: SettingsLevelName,
        private readonly languageName: string
    ) {}

    /** `languageName` is the language level's text; the other levels ignore it. */
    static from(level: SettingsLevelName, languageName: string): SettingsLevelText {
        return new SettingsLevelText(level, languageName);
    }

    get text(): string {
        switch (this.level) {
            case "global":
                return SITE_WIDE_TEXT;
            case "language":
                return this.languageName;
            case "menu":
                return THIS_MENU_TEXT;
            default:
                return THIS_NODE_TEXT;
        }
    }
}
