import { SummaryPhrase } from "./SummaryPhrase.js";
import type { SummaryPhraseOptions } from "./SummaryPhrase.js";
import type { SummaryValues } from "./SummaryValues.js";
import type { SummaryKind } from "./types.js";
import type { SummarySkipReason } from "./types.js";

/**
 * What a record stores when its save is described without a model: the sentence and how it was
 * produced, when there is one, and why no model wrote it. Shaped like the settle params, so a job
 * that falls back hands it over as it is.
 */
export interface SettledSummary {
    summary?: string;
    kind?: SummaryKind;
    reason?: SummarySkipReason;
}

export interface DeterministicSummaryOptions extends SummaryPhraseOptions {
    /** How many fields the sentence names before it counts the rest. */
    maxNamedFields: number;
}

/**
 * The summary of a save written from its values rather than by a model: same input, same field
 * on the record, a different generator.
 *
 * Most saves never qualify for a model, since two short fields give one nothing to say, and those
 * are exactly the saves a mechanical sentence describes well. It needs no job and no model, so it
 * is rendered inside the write and the values it reads are never stored.
 *
 * It quotes short values, so the sentence is the one part of a record that may hold content. The
 * changeset still never does.
 */
export class DeterministicSummary {
    static readonly KIND = "deterministic" satisfies SummaryKind;

    private constructor(private readonly sentence: string) {}

    static of(values: SummaryValues, options: DeterministicSummaryOptions): DeterministicSummary {
        const described = values.entries.filter(entry => entry.before !== entry.after);

        if (described.length === 0) {
            return new DeterministicSummary("");
        }

        const phrases = described
            .slice(0, options.maxNamedFields)
            .map(entry => SummaryPhrase.describing(entry, options));

        const remaining = described.length - phrases.length;

        if (remaining > 0) {
            const noun = remaining === 1 ? "field" : "fields";
            // A verb of its own, so the count never reads as another field in the run above it.
            phrases.push(SummaryPhrase.of("touched", `${remaining} other ${noun}`));
        }

        const sentence = DeterministicSummary.join(phrases);
        const first = sentence.charAt(0).toUpperCase();

        return new DeterministicSummary(`${first}${sentence.slice(1)}.`);
    }

    /**
     * What a record stores for this summary, with the reason no model wrote it. Only the reason
     * when no value moved: the differ shouldn't produce that, and no sentence is better than one
     * asserting a change that didn't happen.
     */
    settling(reason: SummarySkipReason | undefined): SettledSummary {
        const settled: SettledSummary = {};

        if (reason) {
            settled.reason = reason;
        }
        if (this.sentence !== "") {
            settled.summary = this.sentence;
            settled.kind = DeterministicSummary.KIND;
        }

        return settled;
    }

    toString(): string {
        return this.sentence;
    }

    /** `a`, `a and b`, `a, b and c`, with a verb repeated from the phrase before said once. */
    private static join(phrases: SummaryPhrase[]): string {
        const rendered = phrases.map((phrase, index) => {
            const previous = phrases[index - 1];

            if (previous?.verb === phrase.verb) {
                return phrase.tail;
            }
            return `${phrase.verb} ${phrase.tail}`;
        });

        const last = rendered.pop();

        if (rendered.length === 0) {
            return last ?? "";
        }

        return `${rendered.join(", ")} and ${last}`;
    }
}
