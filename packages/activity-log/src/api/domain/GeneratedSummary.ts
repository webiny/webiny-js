/**
 * What a model returned for a summary, and whether it can go on a record.
 */
export class GeneratedSummary {
    /**
     * Two sentences. Anything longer is the model ignoring its instructions, not a longer change,
     * and is refused rather than cut: a record is kept as long as its entry, so a sentence cut off
     * mid-word would stay on the timeline.
     */
    static readonly MAX_LENGTH = 600;

    private constructor(private readonly text: string) {}

    /** Trimmed, because models often pad with blank lines and that's no reason to lose a summary. */
    static from(text: string | undefined): GeneratedSummary {
        const trimmed = (text ?? "").trim();
        return new GeneratedSummary(trimmed);
    }

    isUsable(): boolean {
        return this.text !== "" && this.text.length <= GeneratedSummary.MAX_LENGTH;
    }

    toString(): string {
        return this.text;
    }
}
