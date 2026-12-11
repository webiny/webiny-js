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

describe("asPreviousSave", () => {
    const NOW = Date.UTC(2026, 9, 26, 12, 0, 0);
    const DEBOUNCE = 60 * 1000;
    const SWEEP = 60 * 60 * 1000;

    const writtenAgo = (msAgo: number) => new Date(NOW - msAgo).toISOString();

    const disposition = (summaryState: ActivitySummaryState) => {
        return pending(summaryState).asPreviousSave({
            now: NOW,
            debounceWindowMs: DEBOUNCE,
            sweepThresholdMs: SWEEP
        });
    };

    const waiting = (valuesWrittenOn: string | undefined) =>
        disposition({ values, valuesWrittenOn });

    it("joins a run inside the debounce window", () => {
        expect(waiting(writtenAgo(0))).toBe("run");
        expect(waiting(writtenAgo(DEBOUNCE))).toBe("run");
    });

    it("reclaims values that outlived any job that could consume them", () => {
        expect(waiting(writtenAgo(SWEEP))).toBe("reclaim");
        expect(waiting(writtenAgo(SWEEP * 10))).toBe("reclaim");
    });

    it("leaves a job that is plausibly still running alone", () => {
        // Clearing here would race a live job for its own values. The sweep comes later.
        expect(waiting(writtenAgo(DEBOUNCE + 1))).toBe("ignore");
        expect(waiting(writtenAgo(SWEEP / 2))).toBe("ignore");
        expect(waiting(writtenAgo(SWEEP - 1))).toBe("ignore");
    });

    it("ignores a record that is not waiting for a job", () => {
        // Its values are gone, or a result is already on it: clearing it again changes nothing.
        expect(disposition({ reason: "abandoned" })).toBe("ignore");
        expect(
            record({
                summary: "Already written.",
                summaryState: { values, valuesWrittenOn: writtenAgo(0) }
            }).asPreviousSave({ now: NOW, debounceWindowMs: DEBOUNCE, sweepThresholdMs: SWEEP })
        ).toBe("ignore");
    });

    it("ignores values with no timestamp to age", () => {
        expect(waiting(undefined)).toBe("ignore");
    });

    it("ignores an unparseable timestamp rather than guessing", () => {
        // Guessing wrong destroys values a running job still needs.
        expect(waiting("not a date")).toBe("ignore");
    });

    it("joins rather than clears a record from the future", () => {
        // Clock skew between writers: a negative age is inside the window.
        expect(waiting(writtenAgo(-5000))).toBe("run");
    });
});
