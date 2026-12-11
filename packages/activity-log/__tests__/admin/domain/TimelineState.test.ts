import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { TimelineState } from "~/admin/domain/TimelineState.js";

const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecord => {
    const dto: TimelineRecordDto = {
        id: "rec-1",
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: "corr1",
        changeset: [],
        truncated: false,
        ...overrides
    };
    return TimelineRecord.create(dto);
};

/*
 * The two states that get skipped when building against a populated instance, and which the brief
 * makes acceptance criteria. They are different statements and must not share a message.
 */
describe("TimelineState", () => {
    describe("the empty states are distinct", () => {
        it("an entry with no records at all is unrecorded, not empty", () => {
            /*
             * After an upgrade this is an entry created before the feature and never touched
             * since. "Nothing has happened yet" would be false, and "no activity" reads as loss.
             */
            const state = TimelineState.derive({ records: [], filtersActive: false });

            expect(state.status).toBe("empty-unrecorded");
        });

        it("a filter that matches nothing is a different state entirely", () => {
            // Actionable: clear the filter. Nothing is missing.
            const state = TimelineState.derive({ records: [], filtersActive: true });

            expect(state.status).toBe("empty-filtered");
        });

        it("draws no coverage boundary when there is nothing to draw it against", () => {
            const state = TimelineState.derive({ records: [], filtersActive: false });

            expect(state.coverage).toEqual({ kind: "complete" });
        });
    });

    describe("coverage", () => {
        it("is complete when a creation record is present", () => {
            const records = [
                record({ action: "entry.update" }),
                record({ action: "entry.create" })
            ];

            const state = TimelineState.derive({ records, filtersActive: false });

            expect(state.coverage).toEqual({ kind: "complete" });
        });

        it("is partial when there is activity but no creation record", () => {
            /*
             * The common case after an upgrade: created before the feature, edited yesterday. The
             * save shows, with a boundary saying history before it was not recorded.
             */
            const records = [record({ timestamp: "2026-09-09T12:00:00.000Z" })];

            const state = TimelineState.derive({ records, filtersActive: false });

            expect(state.status).toBe("populated");
            expect(state.coverage).toEqual({
                kind: "partial",
                recordedFrom: "2026-09-09T12:00:00.000Z"
            });
        });

        it("reports the earliest record as the boundary, not the first in the list", () => {
            const records = [
                record({ timestamp: "2026-09-10T10:00:00.000Z" }),
                record({ timestamp: "2026-09-08T09:00:00.000Z" }),
                record({ timestamp: "2026-09-09T09:00:00.000Z" })
            ];

            const state = TimelineState.derive({ records, filtersActive: false });

            expect(state.coverage).toEqual({
                kind: "partial",
                recordedFrom: "2026-09-08T09:00:00.000Z"
            });
        });

        it("claims nothing about coverage while a filter is active", () => {
            /*
             * The creation record may simply be filtered out. Asserting partial coverage here
             * would put a "not recorded" boundary on a complete history.
             */
            const records = [record()];

            const state = TimelineState.derive({ records, filtersActive: true });

            expect(state.coverage).toEqual({ kind: "complete" });
        });

        it("claims nothing about coverage while more pages remain", () => {
            // The creation record may be on a later page.
            const records = [record()];

            const state = TimelineState.derive({ records, filtersActive: false, hasMore: true });

            expect(state.coverage).toEqual({ kind: "complete" });
        });
    });

    describe("the two pre-feature cases the review called out", () => {
        it("created before the feature and never touched: no history to show", () => {
            const state = TimelineState.derive({ records: [], filtersActive: false });

            expect(state.status).toBe("empty-unrecorded");
            expect(state.coverage).toEqual({ kind: "complete" });
        });

        it("created before the feature and edited yesterday: show it, with a boundary", () => {
            const records = [record({ timestamp: "2026-09-09T16:20:00.000Z" })];

            const state = TimelineState.derive({ records, filtersActive: false });

            expect(state.status).toBe("populated");
            expect(state.coverage).toEqual({
                kind: "partial",
                recordedFrom: "2026-09-09T16:20:00.000Z"
            });
        });

        it("distinguishes them, which is the whole point", () => {
            const records = [record()];

            const untouched = TimelineState.derive({ records: [], filtersActive: false });
            const edited = TimelineState.derive({ records, filtersActive: false });

            expect(untouched.status).not.toBe(edited.status);
            expect(untouched.coverage.kind).not.toBe(edited.coverage.kind);
        });
    });
});
