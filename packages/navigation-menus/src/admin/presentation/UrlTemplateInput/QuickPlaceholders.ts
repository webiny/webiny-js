import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

/** Placeholders offered as buttons in the inline row; the rest are in the full menu. */
const MAX = 5;
const SLUG_SUFFIX = ".slug";
const ENTRY_ID_KEY = "entry.entryId";
const FIRST_PUBLISHED_KEY = "entry.firstPublishedOn";
const TEXT_KIND = "text";

/**
 * The placeholders of the inline row (A103): slugs and other per-entry unique text, the entry ID,
 * the first published date, then the rest in API order; five at most, each once.
 */
export class QuickPlaceholders {
    static from(placeholders: SettingPlaceholder[]): SettingPlaceholder[] {
        const unique = placeholders.filter(placeholder =>
            QuickPlaceholders.isUniqueText(placeholder)
        );
        const entryId = placeholders.filter(placeholder => placeholder.key === ENTRY_ID_KEY);
        const firstPublished = placeholders.filter(
            placeholder => placeholder.key === FIRST_PUBLISHED_KEY
        );
        const ordered = [...unique, ...entryId, ...firstPublished, ...placeholders];
        const quick: SettingPlaceholder[] = [];
        for (const placeholder of ordered) {
            if (quick.length === MAX) {
                break;
            }
            if (!quick.some(item => item.key === placeholder.key)) {
                quick.push(placeholder);
            }
        }
        return quick;
    }

    private static isUniqueText(placeholder: SettingPlaceholder): boolean {
        if (placeholder.key === ENTRY_ID_KEY) {
            return false;
        }
        if (placeholder.key.endsWith(SLUG_SUFFIX)) {
            return true;
        }
        return placeholder.uniquePerEntry && placeholder.kind === TEXT_KIND;
    }
}
