import { FieldPath } from "~/shared/FieldPath.js";
import { SummaryValue } from "./SummaryValue.js";
import type { SummaryValueEntry } from "./types.js";

export interface SummaryPhraseOptions {
    /** Values no longer than this are quoted. Longer ones are characterised instead. */
    quotedValueMaxLength: number;
}

/**
 * One changed field as a phrase, split into its verb and the rest so that a run of phrases can say
 * a shared verb once.
 */
export class SummaryPhrase {
    /** How much a value must grow or shrink, relative to its old size, to be called so. */
    private static readonly RESIZE_RATIO = 0.25;

    private constructor(
        readonly verb: string,
        readonly tail: string
    ) {}

    static of(verb: string, tail: string): SummaryPhrase {
        return new SummaryPhrase(verb, tail);
    }

    /**
     * What happened to one field.
     *
     * Quoting is what makes this worth having: "changed On sale from Yes to No" saves a reader the
     * trip to version compare. A value too long to quote is characterised the way the model is told
     * to, because a timeline row holding a paragraph is a timeline nobody reads.
     */
    static describing(entry: SummaryValueEntry, options: SummaryPhraseOptions): SummaryPhrase {
        const path = FieldPath.parse(entry.path);
        const name = path.toReadable(entry.label);
        const before = SummaryValue.from(entry.before);
        const after = SummaryValue.from(entry.after);
        const quotedBefore = before.quoted(options.quotedValueMaxLength);
        const quotedAfter = after.quoted(options.quotedValueMaxLength);

        if (before.isEmpty() && !after.isEmpty()) {
            if (quotedAfter === null) {
                return new SummaryPhrase("filled in", name);
            }
            return new SummaryPhrase("set", `${name} to ${quotedAfter}`);
        }

        if (!before.isEmpty() && after.isEmpty()) {
            return new SummaryPhrase("cleared", name);
        }

        if (quotedBefore !== null && quotedAfter !== null) {
            return new SummaryPhrase("changed", `${name} from ${quotedBefore} to ${quotedAfter}`);
        }

        // A side is too long to quote, or not a value a sentence can hold: say what happened by size.
        const grew = after.length() - before.length();
        const scale = Math.max(before.length(), 1);

        if (grew / scale > SummaryPhrase.RESIZE_RATIO) {
            return new SummaryPhrase("expanded", name);
        }

        if (-grew / scale > SummaryPhrase.RESIZE_RATIO) {
            return new SummaryPhrase("shortened", name);
        }

        return new SummaryPhrase("rewrote", name);
    }
}
