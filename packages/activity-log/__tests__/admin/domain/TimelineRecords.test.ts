import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { HiddenFields } from "~/admin/domain/HiddenFields.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { TimelineRecords } from "~/admin/domain/TimelineRecords.js";

/*
 * What a field hidden from the reader does to a row.
 *
 * Like deciding which fields are hidden, this is presentation rather than access control, and
 * what these tests assert is *what withholding means*, not where it happens.
 */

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

describe("what a hidden field does to a row", () => {
    const hidden = HiddenFields.of(["salary"]);

    // The records as a reader who may not see `salary` reads them.
    const visible = (records: TimelineRecord[]): TimelineRecord[] => {
        return TimelineRecords.of(records).visibleTo(hidden);
    };

    it("takes the summary away when the save touched one", () => {
        // One sentence about the whole save, with no way to remove a field from the middle of it.
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "salary", label: "Salary" }
                ],
                summary: "Changed Salary from “100” to “200”.",
                summaryKind: "deterministic"
            })
        ];

        const [row] = visible(records);

        expect(row!.summary).toBeNull();
        expect(row!.summaryKind).toBeNull();
    });

    it("takes the pending flag with it, so nothing promises a sentence that cannot come", () => {
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "salary", label: "Salary" }
                ],
                summaryPending: true
            })
        ];

        const [row] = visible(records);

        expect(row!.summaryPending).toBe(false);
        expect(row!.isAwaitingSummary()).toBe(false);
    });

    it("leaves a summary alone when every field it describes is visible", () => {
        const records = [
            record({
                changeset: [{ path: "title", label: "Title" }],
                summary: "Changed Title from “Old” to “New”."
            })
        ];

        const [row] = visible(records);

        expect(row!.summary).toBe("Changed Title from “Old” to “New”.");
    });

    it("removes the hidden path and keeps the ones the reader may see", () => {
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "salary", label: "Salary" }
                ]
            })
        ];

        const [row] = visible(records);
        const paths = row!.changeset.map(change => change.path);

        expect(paths).toEqual(["title"]);
    });

    it("leaves no sign that a hidden field changed", () => {
        /*
         * A field the reader may not see is not theirs to act on, so whether it changed is not
         * theirs to know either. The row reads as a complete save of the fields they can see.
         */
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "salary", label: "Salary" }
                ]
            })
        ];

        const [row] = visible(records);

        expect(row!.truncated).toBe(false);
    });

    it("keeps a capped changeset marked as capped", () => {
        // The cap is about the fields the reader can see too, so it still says more changed.
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "salary", label: "Salary" }
                ],
                truncated: true
            })
        ];

        const [row] = visible(records);

        expect(row!.truncated).toBe(true);
    });

    it("leaves out a save that touched only hidden fields", () => {
        const records = [
            record({ changeset: [{ path: "title", label: "Title" }] }),
            record({ changeset: [{ path: "salary", label: "Salary" }] })
        ];

        const rows = visible(records);

        expect(rows).toEqual([records[0]]);
    });

    it("keeps every other action whose changes were all hidden", () => {
        // Creating the entry happened to the entry, not to the hidden field.
        const records = [
            record({ action: "entry.create", changeset: [{ path: "salary", label: "Salary" }] })
        ];

        const rows = visible(records);

        expect(rows).toHaveLength(1);
        expect(rows[0]!.action).toBe("entry.create");
        expect(rows[0]!.changeset).toEqual([]);
    });

    it("keeps a save that changed no field at all", () => {
        // Nothing was hidden from it, so there is nothing to leave out.
        const records = [record({ changeset: [] })];

        const rows = visible(records);

        expect(rows).toEqual(records);
    });

    it("withholds a nested path by the field it is nested in", () => {
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "hero.salary", label: "Salary" }
                ]
            })
        ];

        const [row] = visible(records);
        const paths = row!.changeset.map(change => change.path);

        expect(paths).toEqual(["title"]);
    });

    it("changes nothing at all when the reader may see everything", () => {
        // The same records, not copies of them, so nothing downstream sees a change.
        const records = [record({ changeset: [{ path: "title", label: "Title" }] })];
        const none = HiddenFields.none();

        const rows = TimelineRecords.of(records).visibleTo(none);

        expect(rows).toEqual(records);
        expect(rows[0]).toBe(records[0]);
    });

    it("keeps a record untouched when the hidden fields miss it", () => {
        const untouched = record({ changeset: [{ path: "title", label: "Title" }] });

        const row = untouched.withoutHiddenFields(hidden);

        expect(row).toBe(untouched);
    });
});

describe("comparing two reads of the timeline", () => {
    it("reads equal when a second read brought the same records back", () => {
        // What a summary poll returns until the summary lands. Equal, so the panel keeps the
        // records it holds rather than redraw every row for nothing.
        const held = record({ id: "rec-a", summaryPending: true });
        const again = TimelineRecord.create({
            id: "rec-a",
            targetType: held.targetType,
            targetId: held.targetId,
            revision: held.revision,
            timestamp: held.timestamp,
            actor: held.actor,
            action: held.action,
            source: held.source,
            correlationId: held.correlationId,
            changeset: [...held.changeset],
            truncated: held.truncated,
            summaryPending: true
        });

        const first = TimelineRecords.of([held]);
        const second = TimelineRecords.of([again]);

        expect(first.equals(second)).toBe(true);
    });

    it("differs once a summary arrives on a record it holds", () => {
        const pending = record({ id: "rec-b", summaryPending: true });
        const settled = record({
            id: "rec-b",
            summaryPending: false,
            summary: "Rewrote the intro.",
            summaryKind: "ai"
        });

        const first = TimelineRecords.of([pending]);
        const second = TimelineRecords.of([settled]);

        expect(first.equals(second)).toBe(false);
    });

    it("differs when a record was added", () => {
        const held = record();
        const added = record();

        const first = TimelineRecords.of([held]);
        const second = TimelineRecords.of([added, held]);

        expect(first.equals(second)).toBe(false);
    });
});
