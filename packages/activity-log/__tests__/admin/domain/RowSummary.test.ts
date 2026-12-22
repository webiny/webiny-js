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

// The records as one row, summarised the way the timeline summarises it.
const summarise = (records: TimelineRecord[]): RowSummary => {
    const [item] = TimelineItem.collapse(records);
    return RowSummary.of(item!);
};

const AT_10 = "2026-09-10T10:10:00.000Z";
const AT_15 = "2026-09-10T10:15:00.000Z";
const AT_20 = "2026-09-10T10:20:00.000Z";
const AT_50 = "2026-09-10T10:50:00.000Z";

describe("RowSummary", () => {
    it("says how much changed, not what", () => {
        // A closed row that already named every field would make expanding pointless.
        const records = [
            record({
                changeset: [
                    { path: "title", label: "Title" },
                    { path: "body", label: "Body" }
                ]
            })
        ];

        const summary = summarise(records);
        const keys = Object.keys(summary);

        expect(summary.changedFieldCount).toBe(2);
        expect(keys).not.toContain("changeset");
    });

    it("carries a summary onto the row it covers, and says who wrote it", () => {
        const records = [record({ summary: "Rewrote the intro.", summaryKind: "ai" })];

        const summary = summarise(records);

        expect(summary.sentence!.text).toBe("Rewrote the intro.");
        expect(summary.sentence!.kind).toBe("generated");
        expect(summary.sentence!.isGenerated()).toBe(true);
    });

    it("does not call a rendered summary generated", () => {
        /*
         * The mark exists to separate a model's prose from a restatement of what was recorded.
         * Marking both would make it mean nothing.
         */
        const records = [
            record({ summary: "Changed On sale from Yes to No.", summaryKind: "deterministic" })
        ];

        const summary = summarise(records);

        expect(summary.sentence!.text).toBe("Changed On sale from Yes to No.");
        expect(summary.sentence!.kind).toBe("deterministic");
        expect(summary.sentence!.isGenerated()).toBe(false);
    });

    it("carries no summary when the row has none, which is the usual case", () => {
        const records = [record()];

        const summary = summarise(records);

        expect(summary.sentence).toBeNull();
        expect(summary.sentencePending).toBe(false);
    });

    it("withholds a summary from a row that holds more than one", () => {
        /*
         * A row collapses on an hour and a summary is debounced on a minute, so one row can hold
         * several runs. Putting one of their sentences on the closed row would attribute it to
         * saves it never saw; the expansion shows them all instead.
         */
        const records = [
            record({ timestamp: AT_50, summary: "Rewrote the intro." }),
            record({ timestamp: AT_10, summary: "Tightened the pricing copy." })
        ];

        const summary = summarise(records);

        expect(summary.sentence).toBeNull();
    });

    it("withholds the row's sentence when the row holds more than one run", () => {
        /*
         * The same judgement as refusing to name a field on a truncated changeset: the row stands
         * for more than the sentence on offer, and offering it anyway attributes a statement to
         * saves it was never about.
         */
        const records = [
            record({ id: "a", timestamp: AT_50, summary: "Rewrote the intro." }),
            record({ id: "c", timestamp: AT_10, summary: "Reworded the title." })
        ];

        const summary = summarise(records);

        expect(summary.sentence).toBeNull();
    });

    it("carries the sentence when several saves belong to one run", () => {
        /*
         * Several saves is not several runs. A row that maps onto one run is unambiguous however
         * many saves it holds.
         */
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a" })
        ];

        const summary = summarise(records);

        expect(summary.sentence?.text).toBe("Rewrote the intro.");
    });

    it("never puts pending beside a sentence the row already has", () => {
        /*
         * "Summarising…" beneath a settled sentence reads as though that sentence is the one being
         * worked on. It is not: the run still in flight is a different run.
         */
        const records = [
            record({ id: "a", timestamp: AT_20, summary: "Rewrote the intro." }),
            record({ id: "b", timestamp: AT_15, summaryRunId: "a", summaryPending: true })
        ];

        const summary = summarise(records);

        expect(summary.sentence?.text).toBe("Rewrote the intro.");
        expect(summary.sentencePending).toBe(false);
    });

    it("reports pending when any save in the row is still waiting", () => {
        /*
         * The pending record is the *oldest* in the row, which is where it really sits: the save
         * that dispatched the job is the one carrying the values, and later saves join it. A
         * fixture with the flag on the newest record would pass against an implementation that
         * only ever looked at `latest`.
         */
        const records = [
            record({ timestamp: AT_20 }),
            record({ timestamp: AT_15, summaryPending: true })
        ];

        const summary = summarise(records);

        expect(summary.sentencePending).toBe(true);
    });

    it("does not report pending for a row that has settled without a summary", () => {
        /*
         * Failed, swept, suppressed, never qualified: all the same shape by the time it reaches
         * here, and none of them is something a reader can act on.
         */
        const records = [record({ summaryPending: false })];

        const summary = summarise(records);

        expect(summary.sentencePending).toBe(false);
    });

    it("surfaces the review step and whether a note was left", () => {
        const records = [
            record({
                action: "review.step.approved",
                subject: { id: "s1", label: "Legal review" },
                hasNote: true
            })
        ];

        const summary = summarise(records);

        expect(summary.subjectLabel).toBe("Legal review");
        expect(summary.hasNote).toBe(true);
    });

    it("treats an absent note as no note", () => {
        const records = [record({ action: "review.step.approved" })];

        const summary = summarise(records);

        expect(summary.hasNote).toBe(false);
    });
});

describe("telling a field from a value inside a sentence", () => {
    it("marks the field it names and the values it quotes", () => {
        /*
         * The case that prompted this: two sentence-shaped values either side of a " to " that is
         * not the separator. Unmarked, a reader has to guess, and the obvious guess is wrong.
         */
        const records = [
            record({
                changeset: [{ path: "description", label: "Description" }],
                summary:
                    "Changed Description from “Now I like the new description” to " +
                    "“Now I like the new description, it is really great.”.",
                summaryKind: "deterministic"
            })
        ];

        const summary = summarise(records);

        expect(summary.sentence!.segments).toEqual([
            { text: "Changed ", kind: "text" },
            { text: "Description", kind: "field" },
            { text: " from ", kind: "text" },
            { text: "Now I like the new description", kind: "value" },
            { text: " to ", kind: "text" },
            { text: "Now I like the new description, it is really great.", kind: "value" },
            { text: ".", kind: "text" }
        ]);
    });

    it("marks a field by its full path, not by the leaf inside it", () => {
        /*
         * Two candidates where one contains the other, which is the only shape in which the
         * ordering matters: shortest-first finds "Heading" inside "Hero › Heading" and leaves the
         * crumb behind as prose.
         */
        const records = [
            record({
                changeset: [
                    { path: "heading", label: "Heading" },
                    { path: "hero.heading", label: "Heading" }
                ],
                summary: "Changed Hero › Heading from “Old” to “New”.",
                summaryKind: "deterministic"
            })
        ];

        const summary = summarise(records);
        const fields = summary.sentence!.segments.filter(segment => segment.kind === "field");

        expect(fields).toEqual([{ text: "Hero › Heading", kind: "field" }]);
    });

    it("leaves a model's sentence in one piece", () => {
        /*
         * We wrote the other one, so we can say which span is which. This is prose we did not
         * write, and marking spans in it would assert a structure we cannot verify: the same
         * error as the fabricated currency symbol, made in markup instead of in words.
         */
        const records = [
            record({
                changeset: [{ path: "description", label: "Description" }],
                summary: "Rewrote the Description and raised the price to $1,200.",
                summaryKind: "ai"
            })
        ];

        const summary = summarise(records);

        expect(summary.sentence!.segments).toEqual([
            { text: "Rewrote the Description and raised the price to $1,200.", kind: "text" }
        ]);
    });

    it("marks nothing in a sentence that only names fields", () => {
        // It quotes no values, so there is nothing in it a reader has to tell apart.
        const records = [record({ id: "a", changeset: [{ path: "title", label: "Title" }] })];
        const [item] = TimelineItem.collapse(records);

        const summary = RowSummary.of(item!);
        const disclosure = RowDisclosure.of(item!);

        expect(disclosure.runs[0]!.saves).toHaveLength(1);
        expect(summary.sentence).toBeNull();
    });

    it("does not mark a field the record did not change", () => {
        /*
         * Matched against what the record says changed, not against what the grammar suggests. A
         * sentence mentioning a field it did not touch is a sentence we would be wrong to decorate.
         */
        const records = [
            record({
                changeset: [{ path: "sku", label: "SKU" }],
                summary: "Changed SKU from “1001” to “1002”, and Price was untouched.",
                summaryKind: "deterministic"
            })
        ];

        const summary = summarise(records);
        const fields = summary.sentence!.segments.filter(segment => segment.kind === "field");

        expect(fields).toEqual([{ text: "SKU", kind: "field" }]);
    });
});
