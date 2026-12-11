import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RowDisclosure } from "~/admin/domain/RowDisclosure.js";
import { RowSummary } from "~/admin/domain/RowSummary.js";
import { TimelineItem } from "~/admin/domain/TimelineItem.js";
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

// The records as one row.
const row = (records: TimelineRecord[]): TimelineItem => {
    const [item] = TimelineItem.collapse(records);
    return item!;
};

// The records as one row, opened.
const disclose = (records: TimelineRecord[]): RowDisclosure => {
    const item = row(records);
    return RowDisclosure.of(item);
};

const AT_10 = "2026-09-10T10:10:00.000Z";
const AT_15 = "2026-09-10T10:15:00.000Z";
const AT_20 = "2026-09-10T10:20:00.000Z";
const AT_25 = "2026-09-10T10:25:00.000Z";
const AT_30 = "2026-09-10T10:30:00.000Z";

describe("RowDisclosure", () => {
    it("describes each changed path readably", () => {
        const records = [
            record({
                changeset: [{ path: "sections#a1b2c3d4e5f6.blocks[2].title", label: "Title" }]
            })
        ];

        const disclosure = disclose(records);
        const change = disclosure.runs[0]!.saves[0]!.changes[0]!;

        expect(change.text()).toBe("Sections › Blocks › Title");
    });

    it("states that values are not available rather than leaving it to be inferred", () => {
        // The feature records no content values by design. An empty space would read as a bug.
        const records = [record()];

        const disclosure = disclose(records);

        expect(disclosure.valuesAvailable()).toBe(false);
    });

    it("never carries a value in the changeset, whatever the changeset holds", () => {
        /*
         * Asserted on the shape rather than by searching the JSON for "value": that matched the
         * legitimate `valuesAvailable` flag and would have passed for the wrong reason.
         *
         * The scope narrowed when summaries arrived and it is worth being exact about why. A
         * *change* still carries a path, a label and an operation and nothing else, which is the
         * property this guards. A *summary* is prose written about the change and may quote a
         * fragment of it: that is disclosure by design, gated server-side, and not something this
         * shape can or should prevent.
         */
        const records = [record({ changeset: [{ path: "salary", label: "Salary" }] })];

        const disclosure = disclose(records);
        const disclosureKeys = Object.keys(disclosure).sort();

        expect(disclosureKeys).toEqual(["runs", "truncated"]);

        for (const run of disclosure.runs) {
            const runKeys = Object.keys(run).sort();

            expect(runKeys).toEqual([
                "grouped",
                "id",
                "pending",
                "saves",
                "sentence",
                "showSaveTimes"
            ]);

            for (const save of run.saves) {
                const saveKeys = Object.keys(save).sort();

                expect(saveKeys).toEqual(["changes", "groups", "id", "timestamp", "truncated"]);

                for (const change of save.changes) {
                    const changeKeys = Object.keys(change).sort();

                    expect(changeKeys).toEqual(["ancestors", "label", "operation", "position"]);
                }
            }
        }
    });

    it("keeps each save's fields to that save", () => {
        /*
         * A row can stand for four saves, and merging their changesets answers a question nobody
         * asked: "these six fields changed at some point across them".
         */
        const records = [
            record({ timestamp: AT_20, changeset: [{ path: "title", label: "Title" }] }),
            record({ timestamp: AT_15, changeset: [{ path: "body", label: "Body" }] })
        ];

        const disclosure = disclose(records);
        const labels = disclosure.runs.flatMap(run => {
            return run.saves.map(save => save.changes.map(change => change.label));
        });

        expect(labels).toEqual([["Title"], ["Body"]]);
    });

    it("gathers a save's fields under the containing fields they share", () => {
        // Two fields under the same block would otherwise state that block twice.
        const records = [
            record({
                changeset: [
                    { path: "sections#a1b2c3d4e5f6.title", label: "Title" },
                    { path: "sections#a1b2c3d4e5f6.body", label: "Body" },
                    { path: "slug", label: "Slug" }
                ]
            })
        ];

        const disclosure = disclose(records);
        const groups = disclosure.runs[0]!.saves[0]!.groups;
        const trails = groups.map(group => group.trail.full());
        const fields = groups.map(group => group.fields.map(change => change.label));

        expect(trails).toEqual(["Sections", ""]);
        expect(fields).toEqual([["Title", "Body"], ["Slug"]]);
    });

    it("attaches each sentence to the run it covers, newest first", () => {
        /*
         * Three saves, two runs, and nothing stacked: each sentence sits with the saves it
         * describes rather than in a block above all of them.
         */
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" }),
            record({ id: "c", timestamp: AT_10, summary: "Tightened the pricing copy." })
        ];

        const runs = disclose(records).runs;
        const texts = runs.map(run => run.sentence?.text ?? null);
        const kinds = runs.map(run => run.sentence?.kind);
        const saveIds = runs.map(run => run.saves.map(save => save.id));

        expect(texts).toEqual(["Rewrote the intro.", "Tightened the pricing copy."]);
        expect(kinds).toEqual(["deterministic", "deterministic"]);
        expect(saveIds).toEqual([["a", "b"], ["c"]]);
    });

    it("groups by the run each record names, not by where it sits", () => {
        /*
         * The reason membership is stored at all. Interleaved saves are ordinary (a run debounces
         * on a minute and a row collapses on an hour) and grouping by adjacency would put a
         * sentence at the head of saves it never covered.
         */
        const records = [
            record({ id: "a", timestamp: AT_30, summary: "Rewrote the intro." }),
            record({ id: "x", timestamp: AT_25, summary: "Reworded the title." }),
            record({ id: "b", timestamp: AT_20, summaryRunId: "a" })
        ];

        const runs = disclose(records).runs;
        const runIds = runs.map(run => run.id);
        const firstRunSaveIds = runs[0]!.saves.map(save => save.id);

        expect(runIds).toEqual(["a", "x"]);
        // `b` sits two positions from `a` and still belongs to it.
        expect(firstRunSaveIds).toEqual(["a", "b"]);
    });

    it("gives a record that joined no run a run of its own", () => {
        // The unsummarised majority, and the reason the client needs no special case for them.
        const records = [record({ id: "solo" })];

        const runs = disclose(records).runs;
        const runIds = runs.map(run => run.id);

        expect(runIds).toEqual(["solo"]);
    });

    it("wraps a run that covers several saves under one sentence", () => {
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];

        const runs = disclose(records).runs;

        expect(runs[0]!.grouped).toBe(true);
        // A run of one has nothing to bind together.
        expect(runs[1]!.grouped).toBe(false);
    });

    it("does not wrap a run of several that produced no sentence", () => {
        /*
         * Without a sentence to head it a run is invisible to a reader, and a box around it would
         * assert a grouping that says nothing.
         *
         * Two runs on purpose: with one, the sole-run rule would make this false anyway and the
         * test would pass without the sentence condition doing any work.
         */
        const records = [
            record({ id: "a", timestamp: AT_20 }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];

        const runs = disclose(records).runs;

        expect(runs[0]!.saves).toHaveLength(2);
        expect(runs[0]!.grouped).toBe(false);
    });

    it("does not wrap the only run in a row, however many saves it covers", () => {
        /*
         * Its sentence is in the row's header, so there is nothing in the expansion to distinguish
         * these saves from. A box around every save in the row would assert a grouping that
         * carries no information.
         */
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" })
        ];

        const runs = disclose(records).runs;

        expect(runs).toHaveLength(1);
        expect(runs[0]!.saves).toHaveLength(2);
        expect(runs[0]!.grouped).toBe(false);
    });

    it("does not repeat the row's pending note inside the expansion", () => {
        /*
         * The same rule as the sentence, not a second one: a row with a single run is that run's
         * heading, and the header is on screen when the row opens.
         */
        const records = [record({ id: "a", summaryPending: true })];
        const item = row(records);

        const summary = RowSummary.of(item);
        const disclosure = RowDisclosure.of(item);

        expect(summary.sentencePending).toBe(true);
        expect(disclosure.runs[0]!.pending).toBe(false);
    });

    it("withholds the run's sentence from the expansion when the row already shows it", () => {
        /*
         * A single-save row shows its sentence in the header, and the header stays on screen when
         * the row opens. Showing it again underneath is the duplication this shape removes.
         */
        const records = [record({ id: "a", summary: "Rewrote the intro." })];
        const item = row(records);

        const summary = RowSummary.of(item);
        const disclosure = RowDisclosure.of(item);

        expect(summary.sentence?.text).toBe("Rewrote the intro.");
        expect(disclosure.runs[0]!.sentence).toBeNull();
    });

    it("names the fields when a run has no sentence of its own", () => {
        /*
         * The third kind, and it is not an empty slot. It is what the timeline said before
         * summaries existed, and what a reader gets when one was never written, failed, was
         * reclaimed or is not theirs to see, which is why none of those four looks like a fault.
         */
        const records = [
            record({
                id: "a",
                timestamp: AT_20,
                summary: "Rewrote the intro.",
                changeset: [{ path: "intro", label: "Intro" }]
            }),
            record({
                id: "c",
                timestamp: AT_10,
                changeset: [{ path: "title", label: "Title" }]
            })
        ];

        const runs = disclose(records).runs;
        const sentence = runs[1]!.sentence!;

        expect(sentence.text).toBe("edited Title");
        expect(sentence.kind).toBe("fields");
        expect(sentence.isGenerated()).toBe(false);
    });

    it("does not wrap a run whose sentence only names its fields", () => {
        // That sentence is a restatement of the chips beneath it, so there is nothing to bind.
        const records = [
            record({ id: "a", timestamp: AT_20 }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];

        const runs = disclose(records).runs;

        expect(runs[0]!.grouped).toBe(false);
    });

    it("gives each save its own clock only when the run holds several", () => {
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];

        const runs = disclose(records).runs;

        expect(runs[0]!.showSaveTimes).toBe(true);
        expect(runs[1]!.showSaveTimes).toBe(false);
    });

    it("shows each sentence in the expansion when the row shows none", () => {
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];
        const item = row(records);

        const summary = RowSummary.of(item);
        const disclosure = RowDisclosure.of(item);
        const texts = disclosure.runs.map(run => run.sentence?.text);

        expect(summary.sentence).toBeNull();
        expect(texts).toEqual(["Rewrote the intro.", "Reworded the title."]);
    });

    it("says which run is waiting, rather than which row", () => {
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "c", timestamp: AT_10, summaryPending: true })
        ];

        const runs = disclose(records).runs;
        const pending = runs.map(run => run.pending);

        expect(pending).toEqual([false, true]);
    });

    it("says so when the list is incomplete", () => {
        /*
         * A truncated list rendered as complete is worse than no list: a reader would conclude
         * the unlisted fields did not change.
         */
        const records = [record({ truncated: true })];

        const disclosure = disclose(records);

        expect(disclosure.truncated).toBe(true);
    });
});
