import type { TimelineGroup } from "./TimelineGroup.js";

export interface TimelineHeadlineParams {
    groups: readonly TimelineGroup[];
    filtersActive: boolean;
    /** True while older activity isn't loaded, which changes what the counts can claim. */
    hasMore: boolean;
}

/**
 * The line above the timeline saying what the reader is looking at.
 *
 * Its job is to keep the counts honest. Only part of the history is loaded at a time, so it says
 * "31 saves … loaded" until everything is in. Under a filter it counts matches. "Kept permanently"
 * is stated because retention is something a reader has no other way to learn.
 */
export class TimelineHeadline {
    private constructor(private readonly text: string) {}

    static of(params: TimelineHeadlineParams): TimelineHeadline {
        const { groups, filtersActive, hasMore } = params;
        let saves = 0;

        for (const group of groups) {
            saves += group.saveCount();
        }

        if (saves === 0) {
            if (filtersActive) {
                return new TimelineHeadline("No activity matches these filters");
            }
            return new TimelineHeadline("");
        }

        const savesText = TimelineHeadline.count(saves, "save");
        const revisionsText = TimelineHeadline.count(groups.length, "revision");

        if (filtersActive) {
            return new TimelineHeadline(`${savesText} across ${revisionsText} match`);
        }

        if (hasMore) {
            const text = `${savesText} across ${revisionsText} loaded · older activity available`;
            return new TimelineHeadline(text);
        }

        return new TimelineHeadline(`${savesText} across ${revisionsText} · kept permanently`);
    }

    toString(): string {
        return this.text;
    }

    private static count(count: number, noun: string): string {
        if (count === 1) {
            return `1 ${noun}`;
        }

        return `${count} ${noun}s`;
    }
}
