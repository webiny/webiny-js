import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import type { ActivitySummaryState } from "~/api/domain/types.js";

const WRITTEN_ON = "2026-09-10T08:00:00.000Z";
const WRITTEN_AT = new Date(WRITTEN_ON).getTime();

const values = [{ path: "title", label: "Title", before: "a", after: "b" }];

const record = (extra: Partial<ActivityRecordDto> = {}): ActivityRecord => {
    return ActivityRecord.fromStored({
        id: "rec1",
        targetType: "cms-entry",
        targetId: "entry1",
        revision: "entry1#0001",
        timestamp: WRITTEN_ON,
        actor: { id: "u1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: "c1",
        changeset: [{ path: "title", label: "Title" }],
        truncated: false,
        ...extra
    });
};

const pending = (summaryState: ActivitySummaryState): ActivityRecord => record({ summaryState });

describe("ActivityRecord", () => {
    it("exposes the target without a revision suffix", () => {
        expect(record().target).toEqual({ type: "cms-entry", id: "entry1" });
    });

    it("belongs to its own run unless it joined one", () => {
        expect(record().summaryRunId).toBe("rec1");
        expect(record({ summaryRunId: "rec0" }).summaryRunId).toBe("rec0");
    });

    it("hands back what storage gave it", () => {
        const dto = record({ hasNote: true }).toDto();

        expect(dto.id).toBe("rec1");
        expect(dto.hasNote).toBe(true);
    });

    describe("isSummaryPending", () => {
        it("is pending while it carries values and has settled neither way", () => {
            expect(pending({ values }).isSummaryPending()).toBe(true);
        });

        it("is not pending without values", () => {
            expect(record().isSummaryPending()).toBe(false);
            expect(pending({ values: [] }).isSummaryPending()).toBe(false);
        });

        it("is not pending once a summary arrived", () => {
            expect(
                record({
                    summary: "Changed the title.",
                    summaryState: { values }
                }).isSummaryPending()
            ).toBe(false);
        });

        it("is not pending once a reason was recorded", () => {
            expect(pending({ values, reason: "generation-failed" }).isSummaryPending()).toBe(false);
        });

        it("never expires without a grace period", () => {
            const old = pending({ values, valuesWrittenOn: WRITTEN_ON });

            expect(old.isSummaryPending({ now: WRITTEN_AT + 365 * 86_400_000 })).toBe(true);
        });

        it("is pending within the grace period", () => {
            const fresh = pending({ values, valuesWrittenOn: WRITTEN_ON });

            expect(fresh.isSummaryPending({ graceMs: 60_000, now: WRITTEN_AT + 60_000 })).toBe(
                true
            );
        });

        it("expires after the grace period, so a job that never ran stops claiming a summary", () => {
            const stale = pending({ values, valuesWrittenOn: WRITTEN_ON });

            expect(stale.isSummaryPending({ graceMs: 60_000, now: WRITTEN_AT + 60_001 })).toBe(
                false
            );
        });

        it("treats values it cannot age as expired", () => {
            expect(pending({ values }).isSummaryPending({ graceMs: 60_000 })).toBe(false);
            expect(
                pending({ values, valuesWrittenOn: "not a date" }).isSummaryPending({
                    graceMs: 60_000
                })
            ).toBe(false);
        });
    });

    describe("holding values written before an instant", () => {
        const BEFORE = "2026-09-10T09:00:00.000Z";

        it("holds values written earlier", () => {
            const subject = pending({ values, valuesWrittenOn: WRITTEN_ON });

            expect(subject.holdsValuesWrittenBefore(BEFORE)).toBe(true);
        });

        it("does not hold values written at or after the instant", () => {
            const subject = pending({ values, valuesWrittenOn: BEFORE });

            expect(subject.holdsValuesWrittenBefore(BEFORE)).toBe(false);
        });

        it("holds nothing once the values are cleared, even with their timestamp left", () => {
            const subject = pending({ values: [], valuesWrittenOn: WRITTEN_ON });

            expect(subject.holdsValuesWrittenBefore(BEFORE)).toBe(false);
        });

        it("cannot age values that carry no timestamp", () => {
            const subject = pending({ values });

            expect(subject.holdsValuesWrittenBefore(BEFORE)).toBe(false);
        });
    });
});
