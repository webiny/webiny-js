import { ActionDescription } from "./ActionDescription.js";
import { ChangeDescription } from "./ChangeDescription.js";
import { TimelineItem } from "./TimelineItem.js";
import type { TimelineRecord } from "./TimelineRecord.js";
import { TimelineSentence } from "./TimelineSentence.js";

/**
 * A run of saves: what one summary describes.
 *
 * The API joins consecutive saves by one person to one revision inside a minute, and writes one
 * sentence for all of them. Rows collapse on an hour, so one row often holds several runs: which
 * run a record is in is read from the record, never inferred from its position.
 */
export class SummaryRun {
    private constructor(
        readonly id: string,
        /** The run's records in this row, newest first. */
        readonly records: readonly TimelineRecord[]
    ) {}

    /** The runs a row holds, newest first. */
    static within(item: TimelineItem): SummaryRun[] {
        const order: string[] = [];
        const members = new Map<string, TimelineRecord[]>();

        for (const record of item.records) {
            const id = record.runId();
            const existing = members.get(id);

            if (existing) {
                existing.push(record);
                continue;
            }

            members.set(id, [record]);
            order.push(id);
        }

        return order.map(id => new SummaryRun(id, members.get(id)!));
    }

    /** True while the run's summary job is still in flight. */
    isPending(): boolean {
        return this.records.some(record => record.isAwaitingSummary());
    }

    /**
     * The run's stored sentence, from whichever record carries one. A run whose opening record is
     * in another row shows none here rather than borrowing another run's.
     */
    storedSentence(): TimelineSentence | null {
        const names = this.fieldNames();

        for (const record of this.records) {
            const sentence = TimelineSentence.fromRecord(record, names);

            if (sentence) {
                return sentence;
            }
        }

        return null;
    }

    /**
     * The stored sentence, or one naming the fields the run touched.
     *
     * The fallback isn't a placeholder: it is what a reader gets when a summary was never written,
     * failed, was cleared by the sweep, or isn't theirs to see, so none of those looks like a fault.
     */
    sentence(): TimelineSentence {
        const stored = this.storedSentence();

        if (stored) {
            return stored;
        }

        const [row] = TimelineItem.collapse(this.records);
        const action = ActionDescription.of(row!);
        return TimelineSentence.naming(action.sentence);
    }

    private fieldNames(): string[] {
        const names: string[] = [];

        for (const record of this.records) {
            for (const change of ChangeDescription.ofAll(record.changeset)) {
                names.push(change.text());
            }
        }

        return names;
    }
}
