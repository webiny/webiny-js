import type { TimelineRecord } from "./TimelineRecord.js";

/**
 * How a sentence came to exist, which is what a reader needs to know whether to trust it.
 *
 * `generated` is a model's reading of the change and can be wrong. `deterministic` was built from
 * the recorded values and is exact. `fields` names the fields and quotes nothing: it is what every
 * failure, refusal and suppression falls back to.
 */
export type SentenceKind = "generated" | "deterministic" | "fields";

/** One piece of a sentence: a field that changed, what it held, or the prose between them. */
export interface SentenceSegment {
    text: string;
    kind: "text" | "field" | "value";
}

/** One sentence describing a run of saves, with how it came to exist. */
export class TimelineSentence {
    /** The delimiters the API's mechanical sentence puts round a value it quotes. */
    private static readonly VALUE_OPEN = "“";
    private static readonly VALUE_CLOSE = "”";

    private constructor(
        readonly text: string,
        readonly kind: SentenceKind,
        /**
         * The sentence in parts. Only a deterministic sentence is broken up: we wrote it, so we
         * know which span is a field and which a value. Marking spans in a model's prose would
         * assert a structure nobody checked, so a generated sentence is one `text` segment.
         */
        readonly segments: readonly SentenceSegment[]
    ) {}

    /**
     * The summary a record carries, or null without one.
     *
     * `fieldNames` are the names this run actually changed, so a span is marked a field because
     * the record says it changed, not because the grammar suggested it.
     */
    static fromRecord(
        record: TimelineRecord,
        fieldNames: readonly string[]
    ): TimelineSentence | null {
        if (record.summary === null || record.summary === "") {
            return null;
        }

        if (record.summaryKind === "ai") {
            const segments: SentenceSegment[] = [{ text: record.summary, kind: "text" }];
            return new TimelineSentence(record.summary, "generated", segments);
        }

        const segments = TimelineSentence.segment(record.summary, fieldNames);
        return new TimelineSentence(record.summary, "deterministic", segments);
    }

    /** A sentence that names fields rather than quoting values, so it has nothing to tell apart. */
    static naming(text: string): TimelineSentence {
        const segments: SentenceSegment[] = [{ text, kind: "text" }];
        return new TimelineSentence(text, "fields", segments);
    }

    /** Only a model's prose is marked: everything else on the timeline restates what was recorded. */
    isGenerated(): boolean {
        return this.kind === "generated";
    }

    /**
     * Values found by their delimiters, which the API put there so a boundary could be seen rather
     * than inferred. The delimiters themselves are dropped from the value segment.
     */
    private static segment(text: string, fieldNames: readonly string[]): SentenceSegment[] {
        const unique = new Set(fieldNames);
        // Longest first, or "Hero › Heading" would be found as "Heading" and the crumb left behind.
        const names = [...unique].filter(name => name !== "").sort((a, b) => b.length - a.length);

        const open = TimelineSentence.VALUE_OPEN;
        const close = TimelineSentence.VALUE_CLOSE;
        const quoted = new RegExp(`${open}([^${close}]*)${close}`, "g");
        const segments: SentenceSegment[] = [];
        let cursor = 0;

        for (const found of text.matchAll(quoted)) {
            const index = found.index ?? 0;

            if (index > cursor) {
                const prose = text.slice(cursor, index);
                segments.push(...TimelineSentence.splitOnFieldNames(prose, names));
            }

            segments.push({ text: found[1]!, kind: "value" });
            cursor = index + found[0].length;
        }

        if (cursor < text.length) {
            const prose = text.slice(cursor);
            segments.push(...TimelineSentence.splitOnFieldNames(prose, names));
        }

        return segments;
    }

    private static splitOnFieldNames(text: string, names: readonly string[]): SentenceSegment[] {
        for (const name of names) {
            const at = text.indexOf(name);

            if (at === -1) {
                continue;
            }

            const before = text.slice(0, at);
            const after = text.slice(at + name.length);
            const segments: SentenceSegment[] = [];

            if (at > 0) {
                segments.push(...TimelineSentence.splitOnFieldNames(before, names));
            }

            segments.push({ text: name, kind: "field" });
            segments.push(...TimelineSentence.splitOnFieldNames(after, names));
            return segments;
        }

        if (text === "") {
            return [];
        }

        return [{ text, kind: "text" }];
    }
}
