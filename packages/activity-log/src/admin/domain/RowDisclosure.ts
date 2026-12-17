import { ChangeDescription } from "./ChangeDescription.js";
import { ChangeGroup } from "./ChangeGroup.js";
import { SummaryRun } from "./SummaryRun.js";
import type { TimelineItem } from "./TimelineItem.js";
import type { TimelineSentence } from "./TimelineSentence.js";

/** One save inside an opened row. */
export interface DisclosedSave {
    /** The record's id, which is also the list key. */
    id: string;
    timestamp: string;
    /** Every change the save made, in the order the differ found them. */
    changes: ChangeDescription[];
    /** The same changes, gathered under the containing fields they share. */
    groups: ChangeGroup[];
    truncated: boolean;
}

/** One run of saves inside an opened row. */
export interface DisclosedRun {
    /** The run's id, which is also the list key. */
    id: string;
    /**
     * The run's sentence. Null when the row's header already shows it (a row of one run), and
     * while the run is pending, so nothing moves sideways when the sentence arrives.
     */
    sentence: TimelineSentence | null;
    pending: boolean;
    /** A run of one save happened at the run's time; several need a clock each. */
    showSaveTimes: boolean;
    /**
     * Whether the run gets a wrapper binding its sentence to all its saves. Not for a run of one,
     * a row's only run, or a run whose sentence only names its fields.
     */
    grouped: boolean;
    /** Newest first. */
    saves: DisclosedSave[];
}

/**
 * What an opened row shows.
 *
 * The question the feature's privacy turns on: paths and labels, counts and truncation, never
 * changeset values. That a save carries no values is a declared field, not an empty space a
 * reader has to interpret.
 */
export class RowDisclosure {
    private constructor(
        readonly runs: readonly DisclosedRun[],
        /**
         * More changed than is listed: the changeset hit its cap and the rest were rolled up. A
         * truncated list shown as complete would tell a reader the unlisted fields didn't change.
         */
        readonly truncated: boolean
    ) {}

    static of(item: TimelineItem): RowDisclosure {
        const runs = SummaryRun.within(item);
        // A row of one run is that run's heading, and the heading stays on screen when the row
        // opens, so the opened row repeats none of it: not the sentence, not the pending note.
        const soleRun = runs.length === 1;
        const disclosed = runs.map(run => RowDisclosure.disclose(run, soleRun));

        return new RowDisclosure(disclosed, item.truncated);
    }

    /** Always false: a changeset records which fields changed, never what they became. */
    valuesAvailable(): false {
        return false;
    }

    private static disclose(run: SummaryRun, soleRun: boolean): DisclosedRun {
        const pending = run.isPending();
        const sentence = run.sentence();
        const several = run.records.length > 1;
        let shown: TimelineSentence | null = sentence;

        if (soleRun || pending) {
            shown = null;
        }

        const saves = run.records.map(record => {
            const changes = ChangeDescription.ofAll(record.changeset);

            return {
                id: record.id,
                timestamp: record.timestamp,
                changes,
                groups: ChangeGroup.byPath(changes),
                truncated: record.truncated
            };
        });

        return {
            id: run.id,
            sentence: shown,
            pending: !soleRun && pending,
            showSaveTimes: several,
            grouped: !soleRun && several && sentence.kind !== "fields",
            saves
        };
    }
}
