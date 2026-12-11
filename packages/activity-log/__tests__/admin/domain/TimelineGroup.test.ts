import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TimelineGroup } from "~/admin/domain/TimelineGroup.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";

let seq = 0;

const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecord => {
    seq++;
    const dto: TimelineRecordDto = {
        id: `rec-${seq}`,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: `corr-${seq}`,
        changeset: [],
        truncated: false,
        ...overrides
    };
    return TimelineRecord.create(dto);
};

describe("TimelineGroup.byRevision", () => {
    it("groups activity under its revision", () => {
        const records = [
            record({ revision: "abc#0002", timestamp: "2026-09-10T10:30:00.000Z" }),
            record({ revision: "abc#0001", timestamp: "2026-09-10T10:10:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);
        const revisions = groups.map(group => group.revision.id);

        expect(revisions).toEqual(["abc#0002", "abc#0001"]);
    });

    it("orders groups by their newest activity, not by version", () => {
        /*
         * A review transition can land on an older revision after work started on a newer one.
         * Ordering by version would put stale activity above fresh activity.
         */
        const records = [
            record({
                revision: "abc#0001",
                timestamp: "2026-09-11T10:00:00.000Z",
                action: "review.step.approved"
            }),
            record({ revision: "abc#0002", timestamp: "2026-09-10T10:00:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);
        const revisions = groups.map(group => group.revision.id);

        expect(revisions).toEqual(["abc#0001", "abc#0002"]);
    });

    it("exposes the version for display, and null when absent", () => {
        const records = [
            record({ revision: "abc#0003" }),
            record({ revision: "legacy", timestamp: "2026-09-09T10:00:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);
        const versioned = groups.find(group => group.revision.id === "abc#0003")!;
        const legacy = groups.find(group => group.revision.id === "legacy")!;

        expect(versioned.revision.version).toBe(3);
        expect(legacy.revision.version).toBeNull();
    });

    it("orders records within a group newest first, whatever order they arrived in", () => {
        const records = [
            record({ timestamp: "2026-09-10T10:10:00.000Z" }),
            record({ timestamp: "2026-09-10T10:40:00.000Z" }),
            record({ timestamp: "2026-09-10T10:25:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);

        expect(groups[0]!.items[0]!.latest.timestamp).toBe("2026-09-10T10:40:00.000Z");
    });

    it("collapses within a group", () => {
        const records = [
            record({ timestamp: "2026-09-10T10:20:00.000Z" }),
            record({ timestamp: "2026-09-10T10:15:00.000Z" }),
            record({ timestamp: "2026-09-10T10:10:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);

        expect(groups[0]!.items).toHaveLength(1);
        expect(groups[0]!.items[0]!.records).toHaveLength(3);
    });

    it("reports the group's span", () => {
        const records = [
            record({ timestamp: "2026-09-10T10:40:00.000Z" }),
            record({ timestamp: "2026-09-10T10:05:00.000Z" })
        ];

        const groups = TimelineGroup.byRevision(records);

        expect(groups[0]!.latestTimestamp).toBe("2026-09-10T10:40:00.000Z");
        expect(groups[0]!.earliestTimestamp).toBe("2026-09-10T10:05:00.000Z");
    });

    it("returns nothing for no records", () => {
        const groups = TimelineGroup.byRevision([]);

        expect(groups).toEqual([]);
    });
});

/*
 * The revision header, which is what makes the design's central relationship readable: one
 * revision holds many saves, by several people, over days.
 */
describe("the revision header", () => {
    const nina = { id: "u-1", type: "admin", displayName: "Nina Kovač" };

    it("names the revision, counts its saves and dates them", () => {
        const records = [
            record({ revision: "abc#0002", actor: nina, timestamp: "2026-09-02T10:00:00.000Z" }),
            record({
                revision: "abc#0002",
                actor: nina,
                timestamp: "2026-09-01T10:00:00.000Z",
                action: "entry.publish"
            })
        ];

        const [group] = TimelineGroup.byRevision(records);

        expect(group!.label()).toBe("Revision 2");
        expect(group!.meta()).toBe("2 saves · 1–2 Sep");
    });

    it("lists who was involved, without repeating anyone", () => {
        const records = [
            record({ revision: "abc#0002", actor: nina, timestamp: "2026-09-03T10:00:00.000Z" }),
            record({
                revision: "abc#0002",
                actor: nina,
                timestamp: "2026-09-02T10:00:00.000Z",
                action: "entry.publish"
            }),
            record({
                revision: "abc#0002",
                timestamp: "2026-09-01T10:00:00.000Z",
                actor: { id: "u-2", type: "admin", displayName: "Marko Ilić" }
            })
        ];

        const [group] = TimelineGroup.byRevision(records);

        expect(group!.who()).toBe("Nina Kovač and Marko Ilić");
    });

    it("falls back to the raw revision id when it carries no version", () => {
        const records = [record({ revision: "legacy-id" })];

        const [group] = TimelineGroup.byRevision(records);

        expect(group!.label()).toBe("legacy-id");
    });
});
