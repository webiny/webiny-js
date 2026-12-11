import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TimelineItem } from "~/admin/domain/TimelineItem.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineActorDto } from "~/admin/domain/TimelineRecordDto.js";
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

const AT_10 = "2026-09-10T10:10:00.000Z";
const AT_15 = "2026-09-10T10:15:00.000Z";
const AT_20 = "2026-09-10T10:20:00.000Z";

const REDACTED: TimelineActorDto = { id: "", type: "", displayName: "" };

describe("TimelineItem.collapse", () => {
    it("merges a run of saves by one person into one row", () => {
        const records = [
            record({ timestamp: AT_20 }),
            record({ timestamp: AT_15 }),
            record({ timestamp: AT_10 })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(1);
        expect(items[0]!.records).toHaveLength(3);
    });

    it("keeps the newest record as the row's anchor", () => {
        const records = [record({ timestamp: AT_20 }), record({ timestamp: AT_10 })];

        const items = TimelineItem.collapse(records);

        expect(items[0]!.latest.timestamp).toBe(AT_20);
        expect(items[0]!.earliestTimestamp).toBe(AT_10);
    });

    it("does not merge saves by different people", () => {
        const records = [
            record({ timestamp: AT_20 }),
            record({
                timestamp: AT_15,
                actor: { id: "u-2", type: "admin", displayName: "Grace" }
            })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("does not merge two redacted actors, which would assert they are the same person", () => {
        // Exactly what a reader without actor identity is not allowed to infer.
        const records = [
            record({ timestamp: AT_20, actor: REDACTED }),
            record({ timestamp: AT_15, actor: REDACTED })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("does not merge different actions", () => {
        const records = [
            record({ timestamp: AT_20, action: "entry.publish" }),
            record({ timestamp: AT_15, action: "entry.update" })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("does not merge two publishes, which are two events", () => {
        const records = [
            record({ timestamp: AT_20, action: "entry.publish" }),
            record({ timestamp: AT_15, action: "entry.publish" })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("does not merge across revisions", () => {
        const records = [
            record({ timestamp: AT_20, revision: "abc#0002" }),
            record({ timestamp: AT_15, revision: "abc#0001" })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("does not merge saves far apart in time", () => {
        // A save now and a save tomorrow are not one editing session.
        const records = [
            record({ timestamp: "2026-09-10T10:00:00.000Z" }),
            record({ timestamp: "2026-09-08T10:00:00.000Z" })
        ];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    it("respects a custom gap", () => {
        const records = [record({ timestamp: AT_20 }), record({ timestamp: AT_10 })];

        const items = TimelineItem.collapse(records, { maxGapMs: 60 * 1000 });

        expect(items).toHaveLength(2);
    });

    it("does not merge on an unparseable timestamp", () => {
        const records = [record({ timestamp: "not a date" }), record({ timestamp: AT_10 })];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(2);
    });

    describe("merged changesets", () => {
        it("unions the changed paths", () => {
            const records = [
                record({ timestamp: AT_20, changeset: [{ path: "body", label: "Body" }] }),
                record({ timestamp: AT_15, changeset: [{ path: "title", label: "Title" }] })
            ];

            const items = TimelineItem.collapse(records);
            const paths = items[0]!.changeset.map(change => change.path);

            expect(paths).toEqual(["body", "title"]);
        });

        it("deduplicates a field touched in several saves", () => {
            const records = [
                record({ timestamp: AT_20, changeset: [{ path: "title", label: "Title" }] }),
                record({ timestamp: AT_15, changeset: [{ path: "title", label: "Title" }] })
            ];

            const items = TimelineItem.collapse(records);

            expect(items[0]!.changeset).toHaveLength(1);
        });

        it("keeps the newest label when a field was renamed between saves", () => {
            const records = [
                record({ timestamp: AT_20, changeset: [{ path: "title", label: "Headline" }] }),
                record({ timestamp: AT_15, changeset: [{ path: "title", label: "Title" }] })
            ];

            const items = TimelineItem.collapse(records);

            expect(items[0]!.changeset[0]!.label).toBe("Headline");
        });

        it("treats the same path with different operations as distinct", () => {
            const records = [
                record({
                    timestamp: AT_20,
                    changeset: [{ path: "sections#a", label: "Sections", operation: "moved" }]
                }),
                record({
                    timestamp: AT_15,
                    changeset: [{ path: "sections#a", label: "Sections", operation: "added" }]
                })
            ];

            const items = TimelineItem.collapse(records);

            expect(items[0]!.changeset).toHaveLength(2);
        });

        it("carries truncation forward if any merged record was truncated", () => {
            const records = [
                record({ timestamp: AT_20, truncated: false }),
                record({ timestamp: AT_15, truncated: true })
            ];

            const items = TimelineItem.collapse(records);

            expect(items[0]!.truncated).toBe(true);
        });
    });

    it("returns nothing for no records", () => {
        const items = TimelineItem.collapse([]);

        expect(items).toEqual([]);
    });

    it("leaves a single record as a single row", () => {
        const records = [record()];

        const items = TimelineItem.collapse(records);

        expect(items).toHaveLength(1);
        expect(items[0]!.records).toHaveLength(1);
        expect(items[0]!.earliestTimestamp).toBe(items[0]!.latest.timestamp);
    });
});

/*
 * What a row reports about itself. These were fields of the old row summary and are now read from
 * the row and its newest record.
 */
describe("what a row reports about itself", () => {
    it("counts the records a collapsed row stands for", () => {
        const records = [record({ timestamp: AT_20 }), record({ timestamp: AT_15 })];

        const [item] = TimelineItem.collapse(records);

        expect(item!.occurrences).toBe(2);
        expect(item!.spansTime()).toBe(true);
    });

    it("does not claim a span for a single record", () => {
        const records = [record()];

        const [item] = TimelineItem.collapse(records);

        expect(item!.spansTime()).toBe(false);
    });

    it("reports a redacted actor as redacted rather than as a blank name", () => {
        const records = [record({ actor: REDACTED })];

        const [item] = TimelineItem.collapse(records);

        expect(item!.latest.isActorRedacted()).toBe(true);
    });
});
