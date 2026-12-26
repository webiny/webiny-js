import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ActionDescription } from "~/admin/domain/ActionDescription.js";
import { TimelineItem } from "~/admin/domain/TimelineItem.js";
import { TimelineRecord } from "~/admin/domain/TimelineRecord.js";
import type { TimelineChangeDto } from "~/admin/domain/TimelineRecordDto.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";

/*
 * The sentence a row reads as.
 *
 * This is the design's tone requirement, made testable: the audience is a content editor, and the
 * difference between "added a block" and "entry.update · 1" is the difference between editorial
 * history and a system log.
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

// One row of one record, described the way the timeline describes it.
const describeRow = (overrides: Partial<TimelineRecordDto> = {}): ActionDescription => {
    const records = [record(overrides)];
    const [item] = TimelineItem.collapse(records);
    return ActionDescription.of(item!);
};

// A run of records collapsed into one row, described the same way.
const describeRun = (records: TimelineRecord[]): ActionDescription => {
    const [item] = TimelineItem.collapse(records);
    return ActionDescription.of(item!);
};

// A null operation is an edit, the same as an absent one.
const change = (label: string, operation: string | null = null): TimelineChangeDto => ({
    path: label.toLowerCase(),
    label,
    operation
});

const AT_15 = "2026-09-10T10:15:00.000Z";
const AT_20 = "2026-09-10T10:20:00.000Z";

describe("ordinary saves", () => {
    it("counts the fields", () => {
        const changeset = [change("Title"), change("Body")];

        const action = describeRow({ changeset });

        expect(action.sentence).toBe("edited 2 fields");
        expect(action.badge).toBeNull();
    });

    it("names the field when only one changed", () => {
        /*
         * "edited 1 field" costs a reader a click to learn something the row already knows. The
         * overwhelming majority of saves never qualify for a generated summary, so this sentence
         * is the whole of what they get.
         */
        const changeset = [change("Title")];

        const action = describeRow({ changeset });

        expect(action.sentence).toBe("edited Title");
    });

    it("counts rather than names when the changeset was truncated", () => {
        /*
         * The single entry is then a parent standing in for more changes than the record lists.
         * Naming it as the field that changed would be a plain lie.
         */
        const changeset = [change("Sections")];

        const action = describeRow({ changeset, truncated: true });

        expect(action.sentence).toBe("edited 1 field");
    });

    it("names the field by its captured label, not its path", () => {
        const action = describeRow({
            changeset: [{ path: "hero.heroHeadline", label: "Headline", operation: null }]
        });

        expect(action.sentence).toBe("edited Headline");
    });

    it("falls back to the path when a label was never captured", () => {
        const action = describeRow({
            changeset: [{ path: "hero.heroHeadline", label: "", operation: null }]
        });

        expect(action.sentence).toBe("edited Hero headline");
    });

    it("says a save changed nothing rather than reporting zero fields", () => {
        /*
         * An empty changeset is what a no-op save looks like, and it is also the reason no stored
         * hash is needed to recognise one. "edited 0 fields" would read as a bug.
         */
        const action = describeRow({ changeset: [] });

        expect(action.sentence).toBe("saved without changing any field");
    });
});

describe("structural changes", () => {
    it("names an added block instead of counting fields", () => {
        /*
         * The whole point of reporting a block change at block level: adding a block with twelve
         * fields inside it is one editorial action.
         */
        const changeset = [change("CTA banner", "added")];

        const action = describeRow({ changeset });

        expect(action.sentence).toBe("added a block");
    });

    it("names a removed block", () => {
        const changeset = [change("Newsletter", "removed")];

        const action = describeRow({ changeset });

        expect(action.sentence).toBe("removed a block");
    });

    it("distinguishes one move from a reorder", () => {
        const one = [change("Grid", "moved")];
        const several = [change("A", "moved"), change("B", "moved"), change("C", "moved")];

        const moved = describeRow({ changeset: one });
        const reordered = describeRow({ changeset: several });

        expect(moved.sentence).toBe("moved a block");
        expect(reordered.sentence).toBe("reordered 3 blocks");
    });

    it("lets the dominant operation name the sentence", () => {
        /*
         * A save that both moved a block and edited a field is described by whichever there is
         * more of. Naming every operation produces a sentence longer than the list it summarises.
         */
        const mostlyMoves = [change("A", "moved"), change("B", "moved"), change("Title")];
        const mostlyEdits = [change("A", "moved"), change("Title"), change("Body"), change("Slug")];

        const structural = describeRow({ changeset: mostlyMoves });
        const editorial = describeRow({ changeset: mostlyEdits });

        expect(structural.sentence).toBe("reordered 2 blocks");
        expect(editorial.sentence).toBe("edited 4 fields");
    });

    it("falls back to a count when operations are mixed", () => {
        const changeset = [change("A", "added"), change("B", "removed")];

        const action = describeRow({ changeset });

        expect(action.sentence).toBe("changed 2 blocks");
    });
});

describe("collapsed runs of saves", () => {
    it("leads with the number of saves", () => {
        const title = [change("Title")];
        const body = [change("Body")];
        const records = [
            record({ timestamp: AT_20, changeset: title }),
            record({ timestamp: AT_15, changeset: body })
        ];

        const action = describeRun(records);

        expect(action.sentence).toBe("made 2 saves, editing 2 fields");
    });

    it("names the field when a whole run touched only one", () => {
        /*
         * Several saves to the same field is the commonest shape of a run, and the one a generated
         * summary is least likely to cover: one short field is not enough prose to summarise.
         */
        const title = [change("Title")];
        const records = [
            record({ timestamp: AT_20, changeset: title }),
            record({ timestamp: AT_15, changeset: title })
        ];

        const action = describeRun(records);

        expect(action.sentence).toBe("made 2 saves, editing Title");
    });

    it("counts rather than names when a run was truncated", () => {
        const sections = [change("Sections")];
        const records = [
            record({ timestamp: AT_20, changeset: sections, truncated: true }),
            record({ timestamp: AT_15, changeset: sections })
        ];

        const action = describeRun(records);

        expect(action.sentence).toBe("made 2 saves, editing 1 field");
    });

    it("counts rather than names when the one change was structural", () => {
        /*
         * A run whose only change is a moved block. "editing Sections" would describe it as an
         * edit to a field, which is the one thing it was not.
         */
        const sections = [change("Sections", "moved")];
        const records = [
            record({ timestamp: AT_20, changeset: sections }),
            record({ timestamp: AT_15, changeset: sections })
        ];

        const action = describeRun(records);

        expect(action.sentence).toBe("made 2 saves, editing 1 field");
    });
});

describe("lifecycle actions", () => {
    it.each([
        ["entry.create", "created this entry", "Created"],
        ["entry.revision.create", "created this revision", "New revision"],
        ["entry.publish", "published this revision", "Published"],
        ["entry.unpublish", "unpublished this revision", "Unpublished"],
        ["entry.trash", "moved this entry to the bin", "In the bin"],
        ["entry.restore", "restored this entry from the bin", "Restored"]
    ])("describes %s", (action, sentence, badge) => {
        const described = describeRow({ action });

        expect(described.sentence).toBe(sentence);
        expect(described.badge?.label).toBe(badge);
    });

    it("marks publishing green and deletion red, because the outcomes read differently", () => {
        const published = describeRow({ action: "entry.publish" });
        const deleted = describeRow({ action: "entry.delete" });
        const unpublished = describeRow({ action: "entry.unpublish" });

        expect(published.badge?.tone).toBe("success");
        expect(deleted.badge?.tone).toBe("destructive");
        expect(unpublished.badge?.tone).toBe("warning");
    });
});

describe("review actions", () => {
    it("reads as something a person did", () => {
        const approved = describeRow({ action: "review.step.approved" });
        const requested = describeRow({ action: "review.requested" });

        expect(approved.sentence).toBe("approved a review step");
        expect(requested.sentence).toBe("submitted this for review");
    });

    it.each([
        "review.step.reached",
        "review.step.reassigned",
        "review.step.failed",
        "review.step.restarted",
        "review.overridden"
    ])("gives %s a sentence rather than showing the raw action", action => {
        /*
         * An action without a sentence reads as itself, which is right for one nobody has
         * described yet and wrong for one the workflow already sends.
         */
        const described = describeRow({ action });

        expect(described.sentence).not.toBe(action);
        expect(described.sentence).not.toContain("review.");
    });
});

describe("an action nobody has described yet", () => {
    it("shows itself rather than reading as a save", () => {
        // A new action added on the API side must not silently render as an ordinary edit.
        const action = describeRow({ action: "entry.somethingNew" });

        expect(action.sentence).toBe("entry.somethingNew");
        expect(action.badge).toBeNull();
    });
});
