import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TimelineGroup } from "~/admin/domain/TimelineGroup.js";
import { TimelineHeadline } from "~/admin/domain/TimelineHeadline.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";

let seq = 0;

const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecord => {
    seq++;
    const dto: TimelineRecordDto = {
        id: `rec-${seq}`,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0002",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Nina Kovač" },
        action: "entry.update",
        source: "admin",
        correlationId: `corr-${seq}`,
        changeset: [],
        truncated: false,
        ...overrides
    };
    return TimelineRecord.create(dto);
};

describe("TimelineHeadline", () => {
    it("keeps the count honest while older activity is unloaded", () => {
        /*
         * Only part of the history is loaded at any time, so a bare "12 saves" would be a claim
         * the panel cannot support.
         */
        const records = [record(), record()];
        const groups = TimelineGroup.byRevision(records);

        const headline = TimelineHeadline.of({ groups, filtersActive: false, hasMore: true });

        expect(headline.toString()).toContain("loaded · older activity available");
    });

    it("states retention once everything is in", () => {
        /*
         * Retention is a property a reader has no other way to learn, and it is why a long
         * timeline is expected rather than a sign something is wrong.
         */
        const records = [record()];
        const groups = TimelineGroup.byRevision(records);

        const headline = TimelineHeadline.of({ groups, filtersActive: false, hasMore: false });

        expect(headline.toString()).toBe("1 save across 1 revision · kept permanently");
    });

    it("counts matches rather than the whole under a filter", () => {
        const records = [record(), record()];
        const groups = TimelineGroup.byRevision(records);

        const headline = TimelineHeadline.of({ groups, filtersActive: true, hasMore: false });

        expect(headline.toString()).toBe("2 saves across 1 revision match");
    });

    it("says nothing matched rather than claiming an empty history", () => {
        const headline = TimelineHeadline.of({ groups: [], filtersActive: true, hasMore: false });

        expect(headline.toString()).toBe("No activity matches these filters");
    });

    it("stays silent when there is nothing to describe", () => {
        // The empty state speaks for itself; a summary line above it would be noise.
        const headline = TimelineHeadline.of({ groups: [], filtersActive: false, hasMore: false });

        expect(headline.toString()).toBe("");
    });
});
