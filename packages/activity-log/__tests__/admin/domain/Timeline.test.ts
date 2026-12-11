import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RevisionStatuses } from "~/admin/domain/RevisionStatuses.js";
import { Timeline } from "~/admin/domain/Timeline.js";
import { TimelineFilters } from "~/admin/domain/TimelineFilters.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";

let seq = 0;

// Each record a minute newer than the last, so the order they are made in is the order they happened.
const record = (overrides: Partial<TimelineRecordDto> = {}): TimelineRecord => {
    seq++;
    const minute = String(seq % 60).padStart(2, "0");
    const dto: TimelineRecordDto = {
        id: `rec-${seq}`,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: `2026-09-10T10:${minute}:00.000Z`,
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

const grace = { id: "u-2", type: "admin", displayName: "Grace" };

describe("Timeline", () => {
    it("groups, collapses and derives state in one pass", () => {
        const records = [record({ action: "entry.create" }), record()];

        const timeline = Timeline.build({ records, hasMore: false });

        expect(timeline.state.status).toBe("populated");
        expect(timeline.state.coverage).toEqual({ kind: "complete" });
        expect(timeline.groups).toHaveLength(1);
    });

    it("reports the unrecorded state for an entry with nothing at all", () => {
        const timeline = Timeline.build({ records: [], hasMore: false });

        expect(timeline.state.status).toBe("empty-unrecorded");
        expect(timeline.groups).toEqual([]);
    });

    it("reports the filtered-empty state separately", () => {
        const filters = TimelineFilters.of({ actorId: "u-9" });

        const timeline = Timeline.build({ records: [], filters, hasMore: false });

        expect(timeline.state.status).toBe("empty-filtered");
        expect(timeline.filtersActive).toBe(true);
    });

    describe("filter options", () => {
        it("offers each distinct actor once", () => {
            const records = [record(), record(), record({ actor: grace })];

            const timeline = Timeline.build({ records, hasMore: false });

            expect(timeline.options.actors).toEqual([
                { id: "u-1", displayName: "Ada", isMachine: false, rows: 2 },
                { id: "u-2", displayName: "Grace", isMachine: false, rows: 1 }
            ]);
        });

        it("puts the busiest actor first, because that is who the history is about", () => {
            const records = [record({ actor: grace }), record(), record()];

            const timeline = Timeline.build({ records, hasMore: false });
            const names = timeline.options.actors.map(actor => actor.displayName);

            expect(names).toEqual(["Ada", "Grace"]);
        });

        it("marks a writer that was not a person at a keyboard", () => {
            /*
             * The reader's question is whether a human did this, so the two are offered together
             * and told apart by their mark rather than split into separate lists.
             */
            const records = [
                record({ actor: { id: "k-1", type: "api-key", displayName: "sync" } })
            ];

            const timeline = Timeline.build({ records, hasMore: false });

            expect(timeline.options.actors[0]!.isMachine).toBe(true);
        });

        it("does not offer a redacted actor as a blank option", () => {
            // A reader without actor identity cannot filter by actor, and the API rejects it.
            const records = [record({ actor: { id: "", type: "", displayName: "" } })];

            const timeline = Timeline.build({ records, hasMore: false });

            expect(timeline.options.actors).toEqual([]);
        });

        it("offers each distinct revision once, newest first", () => {
            /*
             * By version, not by when a record arrived: the first record touching an older
             * revision can easily post-date the first one touching a newer one, and ordering by
             * arrival put "Revision 4, Revision 2, Revision 3, Revision 1" in the running admin.
             */
            const records = [
                record({ revision: "abc#0003" }),
                record({ revision: "abc#0001" }),
                record({ revision: "abc#0003" })
            ];

            const timeline = Timeline.build({ records, hasMore: false });

            expect(timeline.options.revisions).toEqual([
                { revision: "abc#0003", label: "Revision 3", status: null, rows: 2 },
                { revision: "abc#0001", label: "Revision 1", status: null, rows: 1 }
            ]);
        });

        it("puts a revision it cannot place a number on last", () => {
            const records = [record({ revision: "loose" }), record({ revision: "abc#0002" })];

            const timeline = Timeline.build({ records, hasMore: false });
            const revisions = timeline.options.revisions.map(option => option.revision);

            expect(revisions).toEqual(["abc#0002", "loose"]);
        });

        it("names the revision the way the header above its rows does", () => {
            /*
             * Three places name the same revision: the sticky header, this option and the
             * control that carries it once chosen. A raw id in one of them reads as a different
             * revision entirely.
             */
            const records = [record({ revision: "abc#0002" })];

            const timeline = Timeline.build({ records, hasMore: false });

            expect(timeline.options.revisions[0]!.label).toBe("Revision 2");
            expect(timeline.groups[0]!.label()).toBe("Revision 2");
        });

        it("says which revision is live, not only which one is being read", () => {
            /*
             * The point of the label. A reader on a draft needs to see that an older revision is
             * the published one, which is exactly the case where the revision being viewed is not
             * the revision that is live.
             */
            const records = [record({ revision: "abc#0003" }), record({ revision: "abc#0001" })];
            const statuses = RevisionStatuses.of({
                currentRevision: "abc#0003",
                currentStatus: "draft",
                statuses: { "abc#0003": "draft", "abc#0001": "published" }
            });

            const timeline = Timeline.build({ records, hasMore: false, statuses });

            /*
             * Looked up rather than indexed: which revision carries which status is the point
             * here, and the order the two arrive in has its own test.
             */
            const optionStatus = (revision: string): string | null | undefined => {
                const option = timeline.options.revisions.find(
                    candidate => candidate.revision === revision
                );
                return option?.status;
            };
            const groupStatus = (revision: string): string | null => {
                const group = timeline.groups.find(candidate => candidate.revision.id === revision);
                return timeline.statusOf(group!);
            };

            expect(optionStatus("abc#0003")).toBe("draft");
            expect(optionStatus("abc#0001")).toBe("published");
            expect(groupStatus("abc#0003")).toBe("draft");
            expect(groupStatus("abc#0001")).toBe("published");
        });

        it("labels the revision on screen before the revision list arrives", () => {
            /*
             * The list loads asynchronously and the form knows the viewed revision's status at
             * once. Without the fallback the label would appear a moment after the rows do.
             */
            const records = [record({ revision: "abc#0003" })];
            const statuses = RevisionStatuses.of({
                currentRevision: "abc#0003",
                currentStatus: "published",
                statuses: {}
            });

            const timeline = Timeline.build({ records, hasMore: false, statuses });

            expect(timeline.options.revisions[0]!.status).toBe("published");
        });

        it("carries the publishing status only for the revision whose status is known", () => {
            /*
             * Activity records say which revision a change landed on and nothing about how it is
             * published. Only the form knows, and only about the one it is showing, so anything
             * else would be a guess presented as a fact.
             */
            const records = [record({ revision: "abc#0003" }), record({ revision: "abc#0001" })];
            const statuses = RevisionStatuses.of({
                currentRevision: "abc#0003",
                currentStatus: "draft"
            });

            const timeline = Timeline.build({ records, hasMore: false, statuses });
            const known = timeline.options.revisions.map(option => option.status);

            expect(known).toEqual(["draft", null]);
        });

        it("builds the options from the unfiltered records when it is given them", () => {
            /*
             * Filtering happens on the server, so once a revision filter is applied the records on
             * screen are only that revision's. Options built from those would offer exactly the
             * value already chosen, and the reader could not move to another revision.
             */
            const records = [record({ revision: "abc#0003" })];
            const catalog = [record({ revision: "abc#0003" }), record({ revision: "abc#0001" })];
            const filters = TimelineFilters.of({ revision: "abc#0003" });

            const timeline = Timeline.build({ records, filters, hasMore: false, catalog });
            const revisions = timeline.options.revisions.map(option => option.revision);

            expect(revisions).toEqual(["abc#0003", "abc#0001"]);
        });
    });

    it("marks the revision the form shows as current, whatever revision is newest", () => {
        // A review action can land on an older revision, so the newest group is not the current one.
        const records = [record({ revision: "abc#0003" }), record({ revision: "abc#0001" })];
        const statuses = RevisionStatuses.of({ currentRevision: "abc#0003" });

        const timeline = Timeline.build({ records, hasMore: false, statuses });
        const [newest, older] = timeline.groups;

        expect(newest!.revision.id).toBe("abc#0001");
        expect(timeline.isCurrent(newest!)).toBe(false);
        expect(timeline.isCurrent(older!)).toBe(true);
    });

    it("does not claim partial coverage while more pages remain", () => {
        // The creation record may be on a later page.
        const records = [record()];

        const timeline = Timeline.build({ records, hasMore: true });

        expect(timeline.state.coverage).toEqual({ kind: "complete" });
    });

    it("claims partial coverage once everything is loaded and no creation appears", () => {
        const records = [record({ timestamp: "2026-09-09T09:00:00.000Z" })];

        const timeline = Timeline.build({ records, hasMore: false });

        expect(timeline.state.coverage).toMatchObject({ kind: "partial" });
    });
});
