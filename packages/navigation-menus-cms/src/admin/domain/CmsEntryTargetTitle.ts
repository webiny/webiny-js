import type { CmsEntryOption } from "./CmsEntryOption.js";

/** The title a menu node shows for its entry: the published title where there is one, else the latest. */
export class CmsEntryTargetTitle {
    private constructor(private readonly title: string | null) {}

    static from(entry: CmsEntryOption | null): CmsEntryTargetTitle {
        if (!entry) {
            return new CmsEntryTargetTitle(null);
        }
        return new CmsEntryTargetTitle(entry.publishedTitle || entry.title || null);
    }

    /** `null` when untitled. */
    toTitle(): string | null {
        return this.title;
    }
}
