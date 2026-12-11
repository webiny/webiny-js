/**
 * One side of a changed field, as a summary reads it: what the field held before the save, or what
 * it holds after.
 *
 * Values come straight from an entry, so any of them can have any shape. Every question here
 * answers safely for anything.
 */
export class SummaryValue {
    /**
     * The quotation marks a text value is wrapped in.
     *
     * Typographic rather than plain, because a plain double quote is a character values contain and
     * these have to mark a boundary. "changed Description from Now I like it to Now I like it, it is
     * great" has two sentence-shaped values and one " to " that is not a separator, and nothing in
     * it says which is which.
     */
    static readonly OPEN_QUOTE = "“";
    static readonly CLOSE_QUOTE = "”";

    private static readonly QUOTE_MARKS = /[“”]/g;
    private static readonly WHITESPACE_RUNS = /\s+/g;

    private constructor(private readonly value: unknown) {}

    static from(value: unknown): SummaryValue {
        return new SummaryValue(value);
    }

    /** Absent: a filled-in or cleared field, rather than a changed one. */
    isEmpty(): boolean {
        if (this.value === undefined || this.value === null) {
            return true;
        }

        if (typeof this.value === "string") {
            return this.value.trim() === "";
        }

        return Array.isArray(this.value) && this.value.length === 0;
    }

    /**
     * How much the value holds: a string's length, a structured value's serialised length, nothing
     * for an absent one.
     *
     * Rich text is a document rather than a string, and its serialised size is a fair proxy for how
     * much prose it holds. It is only ever compared, never shown.
     */
    length(): number {
        if (typeof this.value === "string") {
            return this.value.length;
        }

        if (this.value === undefined || this.value === null) {
            return 0;
        }

        try {
            return JSON.stringify(this.value)?.length ?? 0;
        } catch {
            return 0;
        }
    }

    /**
     * The value as a sentence can quote it, or `null` when it can't.
     *
     * Only what a reader takes in at a glance is quotable: a boolean (as Yes or No, because this is
     * editorial prose), a number, and a string no longer than `maxLength` once its whitespace is
     * flattened. An object is never quoted: `{"_id":"a1b2"}` in a sentence is worse than nothing.
     *
     * Text is wrapped in typographic quotes, and a quote mark inside it is straightened so it can't
     * end the value early. Booleans and numbers are left bare: a boundary is only worth marking
     * where one is in doubt.
     */
    quoted(maxLength: number): string | null {
        if (typeof this.value === "boolean") {
            return this.value ? "Yes" : "No";
        }

        if (typeof this.value === "number") {
            return String(this.value);
        }

        if (typeof this.value !== "string") {
            return null;
        }

        const flattened = this.value.replace(SummaryValue.WHITESPACE_RUNS, " ").trim();

        if (flattened.length === 0 || flattened.length > maxLength) {
            return null;
        }

        const safe = flattened.replace(SummaryValue.QUOTE_MARKS, '"');

        return `${SummaryValue.OPEN_QUOTE}${safe}${SummaryValue.CLOSE_QUOTE}`;
    }

    /**
     * The value as text for a model to read: a string as it is, anything else serialised, and a
     * marker for an absent or unreadable one.
     */
    toText(): string {
        if (this.value === undefined || this.value === null) {
            return "(empty)";
        }

        if (typeof this.value === "string") {
            return this.value;
        }

        try {
            return JSON.stringify(this.value) ?? String(this.value);
        } catch {
            return "(unreadable)";
        }
    }
}
