import { ChangeDescription } from "./ChangeDescription.js";
import type { TimelineItem } from "./TimelineItem.js";

export type ActionBadgeTone = "success" | "warning" | "destructive" | "neutral";

export interface ActionBadge {
    label: string;
    tone: ActionBadgeTone;
}

interface OperationCounts {
    added: number;
    removed: number;
    moved: number;
    replaced: number;
    edited: number;
}

/**
 * What a row says happened, as the rest of a sentence starting with who did it: "edited 3 fields",
 * not "ENTRY_UPDATE (3)". The audience is a content editor, not a developer.
 *
 * An action this doesn't know reads as itself, so an action added on the API later shows up rather
 * than silently reading as a save.
 */
export class ActionDescription {
    private static readonly SENTENCES: Readonly<Record<string, string>> = {
        "entry.create": "created this entry",
        "entry.revision.create": "created this revision",
        "entry.revision.delete": "deleted a revision",
        "entry.revision.describe": "described this revision",
        "entry.publish": "published this revision",
        "entry.unpublish": "unpublished this revision",
        "entry.republish": "republished this revision",
        "entry.move": "moved this entry to another folder",
        "entry.trash": "moved this entry to the bin",
        "entry.restore": "restored this entry from the bin",
        "entry.delete": "deleted this entry permanently",
        "review.requested": "submitted this for review",
        "review.step.reached": "moved the review on to a new step",
        "review.step.started": "started a review step",
        "review.step.takenOver": "took over a review step",
        "review.step.reassigned": "reassigned a review step",
        "review.step.approved": "approved a review step",
        "review.step.rejected": "rejected a review step",
        "review.step.failed": "could not complete a review step",
        "review.step.restarted": "restarted a review step",
        "review.cancelled": "cancelled the review",
        "review.approved": "approved this for publishing",
        "review.rejected": "rejected this for publishing",
        "review.overridden": "published this without waiting for approval"
    };

    /**
     * Only for actions whose outcome matters more than the verb: publishing state, a new revision,
     * a deletion, a review decision. An ordinary save gets none; a badge on nearly every row is
     * noise.
     */
    private static readonly BADGES: Readonly<Record<string, ActionBadge>> = {
        "entry.create": { label: "Created", tone: "neutral" },
        "entry.revision.create": { label: "New revision", tone: "neutral" },
        "entry.revision.delete": { label: "Revision deleted", tone: "destructive" },
        "entry.publish": { label: "Published", tone: "success" },
        "entry.republish": { label: "Published", tone: "success" },
        "entry.unpublish": { label: "Unpublished", tone: "warning" },
        "entry.trash": { label: "In the bin", tone: "warning" },
        "entry.restore": { label: "Restored", tone: "neutral" },
        "entry.delete": { label: "Deleted", tone: "destructive" },
        "review.approved": { label: "Approved", tone: "success" },
        "review.rejected": { label: "Rejected", tone: "destructive" },
        "review.overridden": { label: "Approval skipped", tone: "warning" },
        "review.step.approved": { label: "Step approved", tone: "success" },
        "review.step.rejected": { label: "Step rejected", tone: "destructive" },
        "review.step.failed": { label: "Step failed", tone: "destructive" }
    };

    private constructor(
        readonly sentence: string,
        readonly badge: ActionBadge | null
    ) {}

    static of(item: TimelineItem): ActionDescription {
        const action = item.latest.action;

        if (action === "entry.update") {
            return ActionDescription.ofSaves(item);
        }

        const sentence = ActionDescription.SENTENCES[action] ?? action;
        const badge = ActionDescription.BADGES[action] ?? null;
        return new ActionDescription(sentence, badge);
    }

    private static ofSaves(item: TimelineItem): ActionDescription {
        if (item.occurrences === 1) {
            const sentence = ActionDescription.describeSave(item);
            return new ActionDescription(sentence, null);
        }

        // A collapsed run leads with its count: "6 fields across 4 saves" and "6 fields in one
        // save" are different events.
        const saves = ActionDescription.plural(item.occurrences, "save");
        const fields = ActionDescription.plural(item.changeset.length, "field");
        const edited = ActionDescription.singleFieldName(item) ?? fields;
        return new ActionDescription(`made ${saves}, editing ${edited}`, null);
    }

    /**
     * One save, described by whichever operation there is most of.
     *
     * A save that moved a block and edited a field reads as the larger of the two, and the field
     * list says the rest. Naming every operation gives "added a block, moved 2 blocks and edited 4
     * fields", which is longer than the list it summarises.
     */
    private static describeSave(item: TimelineItem): string {
        if (item.changeset.length === 0) {
            // What a no-op save looks like. "edited 0 fields" would read as a bug.
            return "saved without changing any field";
        }

        const counts = ActionDescription.countOperations(item);
        const structural = counts.added + counts.removed + counts.moved + counts.replaced;

        if (structural > 0 && structural >= counts.edited) {
            return ActionDescription.describeStructural(counts, structural);
        }

        const named = ActionDescription.singleFieldName(item);

        if (named) {
            return `edited ${named}`;
        }

        const fields = ActionDescription.plural(item.changeset.length, "field");
        return `edited ${fields}`;
    }

    private static describeStructural(counts: OperationCounts, structural: number): string {
        if (counts.moved === structural) {
            return ActionDescription.blocks(counts.moved, "moved a block", "reordered");
        }
        if (counts.added === structural) {
            return ActionDescription.blocks(counts.added, "added a block", "added");
        }
        if (counts.removed === structural) {
            return ActionDescription.blocks(counts.removed, "removed a block", "removed");
        }
        if (counts.replaced === structural) {
            return ActionDescription.blocks(counts.replaced, "replaced a block", "replaced");
        }

        const blocks = ActionDescription.plural(structural, "block");
        return `changed ${blocks}`;
    }

    private static blocks(count: number, one: string, verb: string): string {
        if (count === 1) {
            return one;
        }

        return `${verb} ${count} blocks`;
    }

    /**
     * The one changed field, named instead of counted: "edited 1 field" costs a reader a click to
     * learn what the row already knows.
     *
     * Not for several fields (the expanded row is the list), a structural change ("added a block"
     * says more), or a truncated changeset, where the single entry is a parent standing in for
     * more changes than it lists and naming it as the field that changed would be untrue.
     */
    private static singleFieldName(item: TimelineItem): string | null {
        if (item.truncated || item.changeset.length !== 1) {
            return null;
        }

        const change = ChangeDescription.of(item.changeset[0]!);

        if (change.isStructural()) {
            return null;
        }

        return change.label;
    }

    private static countOperations(item: TimelineItem): OperationCounts {
        const counts: OperationCounts = { added: 0, removed: 0, moved: 0, replaced: 0, edited: 0 };

        for (const change of item.changeset) {
            if (change.operation === "added") {
                counts.added++;
            } else if (change.operation === "removed") {
                counts.removed++;
            } else if (change.operation === "moved") {
                counts.moved++;
            } else if (change.operation === "replaced") {
                counts.replaced++;
            } else {
                counts.edited++;
            }
        }

        return counts;
    }

    private static plural(count: number, singular: string): string {
        if (count === 1) {
            return `1 ${singular}`;
        }

        return `${count} ${singular}s`;
    }
}
