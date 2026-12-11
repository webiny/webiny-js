import { ChangeDescription } from "./ChangeDescription.js";
import { NameList } from "./NameList.js";
import { SummaryRun } from "./SummaryRun.js";
import type { TimelineItem } from "./TimelineItem.js";
import type { TimelineSentence } from "./TimelineSentence.js";

/**
 * What a row states before anyone opens it.
 *
 * Not which fields changed, only how many: the list is what opening a row is for. The sentence is
 * the exception, because it says what the run was about rather than listing it.
 */
export class RowSummary {
    private constructor(
        /** Present for a review action: which step it concerned. */
        readonly subjectLabel: string | null,
        /** True when a review decision carried a note. The note itself is never available. */
        readonly hasNote: boolean,
        readonly changedFieldCount: number,
        /** How many changed fields the reader may not see, across the row's records. */
        readonly hiddenFieldCount: number,
        /** The fields as one phrase, three names at most, for a row with no sentence. */
        readonly fieldsLine: string,
        readonly truncated: boolean,
        /**
         * The sentence, only when the row is exactly one run. A row holding several runs would
         * attribute one run's sentence to saves it was never about.
         *
         * Null is never a failure to show: a row whose run produced no sentence, whose job failed,
         * whose sentence this reader may not see, or that holds two runs all arrive as null, and
         * every one still has its field names.
         */
        readonly sentence: TimelineSentence | null,
        /**
         * Waiting for a sentence it doesn't have yet. Never set beside one it already has: that
         * would read as though the shown sentence is the one being rewritten.
         */
        readonly sentencePending: boolean
    ) {}

    static of(item: TimelineItem): RowSummary {
        const latest = item.latest;
        const runs = SummaryRun.within(item);
        let sentence: TimelineSentence | null = null;

        if (runs.length === 1) {
            sentence = runs[0]!.storedSentence();
        }

        const pending = item.records.some(record => record.isAwaitingSummary());
        const labels = ChangeDescription.ofAll(item.changeset).map(change => change.label);
        const fieldsLine = NameList.of(labels).toString();
        let hiddenFieldCount = 0;

        for (const record of item.records) {
            hiddenFieldCount += record.hiddenFieldCount;
        }

        return new RowSummary(
            latest.subject?.label ?? null,
            latest.hasNote,
            item.changeset.length,
            hiddenFieldCount,
            fieldsLine,
            item.truncated,
            sentence,
            sentence === null && pending
        );
    }
}
