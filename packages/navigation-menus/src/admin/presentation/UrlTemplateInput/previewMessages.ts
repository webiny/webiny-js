import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";

export const PREVIEW_FAILED_TEXT = "The preview could not load.";
export const PLACEHOLDERS_FAILED_TEXT = "The placeholders could not load.";
// Decision 7 (placeholder).
export const PREVIEW_LINE_PREFIX = "Preview: ";

const REASON_TEXTS: Record<string, string> = {
    noLanguage: "This template uses {language}, and this level has no language.",
    invalidDate: "A date in this template can't be formatted.",
    invalidValue: "A value in this template can't be used in a URL.",
    noEntry: "There is no published entry to preview with.",
    unsafeUrl: "The resulting URL is not safe."
};

/** The text of a preview that returned no URL (Decision 7). */
export class PreviewMessage {
    static from(preview: SettingPreview): string {
        // An invalid template without its errors still says something.
        if (preview.reason === "invalidTemplate" && preview.errors.length > 0) {
            return preview.errors.join(" ");
        }
        if (preview.reason === "missingValue") {
            return `{${preview.placeholder}} has no value on the preview entry.`;
        }
        return (preview.reason ? REASON_TEXTS[preview.reason] : undefined) ?? PREVIEW_FAILED_TEXT;
    }
}
