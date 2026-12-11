import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";

/** Placeholders offered as buttons in the inline row; the rest are in the full menu. */
const MAX = 5;
const ENTRY_VALUES_PREFIX = "entry.values.";
const SLUG_SUFFIX = ".slug";
const ENTRY_ID_KEY = "entry.entryId";
const FIRST_PUBLISHED_KEY = "entry.firstPublishedOn";
const TEXT_KIND = "text";

/**
 * The placeholders of the inline row (A103): the entry's slug fields, its other per-entry unique
 * text fields, the entry ID, the first published date, then the rest in API order (system keys
 * such as `entry.id` included); five at most, each once.
 */
export class QuickPlaceholders {
    static from(placeholders: SettingPlaceholder[]): SettingPlaceholder[] {
        const values = placeholders.filter(placeholder =>
            placeholder.key.startsWith(ENTRY_VALUES_PREFIX)
        );
        const slugs = values.filter(placeholder => placeholder.key.endsWith(SLUG_SUFFIX));
        const unique = values.filter(
            placeholder => placeholder.uniquePerEntry && placeholder.kind === TEXT_KIND
        );
        const entryId = placeholders.filter(placeholder => placeholder.key === ENTRY_ID_KEY);
        const firstPublished = placeholders.filter(
            placeholder => placeholder.key === FIRST_PUBLISHED_KEY
        );
        const ordered = [...slugs, ...unique, ...entryId, ...firstPublished, ...placeholders];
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
}
