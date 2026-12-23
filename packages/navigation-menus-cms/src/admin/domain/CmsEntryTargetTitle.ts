import type { CmsEntryOption } from "./CmsEntryOption.js";

export class CmsEntryTargetTitle {
    private constructor(private readonly title: string | null) {}

    static from(entry: CmsEntryOption | null): CmsEntryTargetTitle {
        if (!entry) {
            return new CmsEntryTargetTitle(null);
        }
        return new CmsEntryTargetTitle(entry.publishedTitle || entry.title || null);
    }

    toTitle(): string | null {
        return this.title;
    }
}
