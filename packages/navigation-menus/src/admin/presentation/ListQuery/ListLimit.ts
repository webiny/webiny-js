export interface ListLimitErrorInput {
    /** The stored `limit`. */
    limit: unknown;
    /** 0 until described. */
    maxLimit: number;
    /** The `limit` passed to `init`, for the "maximum changed" sentence. */
    initLimit: unknown;
    /** Data path to message. */
    errors: Record<string, string>;
}

/** The Limit field of a list query: its text, note and error over the described maximum. */
export class ListLimit {
    private static readonly DEFAULT_LIMIT = 10;
    private static readonly INTEGER_TEXT = /^-?\d+$/;

    /** The Limit field text of a stored `limit`: the number, or empty when none is stored. */
    public static toText(limit: unknown): string {
        return typeof limit === "number" ? String(limit) : "";
    }

    /**
     * The limit to store, or `undefined` for an empty, non-integer or below-one text (the key is
     * removed and the server default applies).
     */
    public static parse(text: string): number | undefined {
        const trimmed = text.trim();
        if (!ListLimit.INTEGER_TEXT.test(trimmed)) {
            return undefined;
        }
        const limit = Number(trimmed);
        return limit >= 1 ? limit : undefined;
    }

    /**
     * The Limit field text after new props: the typed text while it still means the stored limit
     * (so "0" or "" stays as typed), else the stored limit as text.
     */
    public static followText(text: string, limit: unknown): string {
        return ListLimit.parse(text) === limit ? text : ListLimit.toText(limit);
    }

    /** The Limit field note: "Default 10, up to <maxLimit>" (without a known maximum, "Default 10"). */
    public static note(maxLimit: number): string {
        if (maxLimit <= 0) {
            return `Default ${ListLimit.DEFAULT_LIMIT}`;
        }
        return `Default ${ListLimit.DEFAULT_LIMIT}, up to ${maxLimit}`;
    }

    /**
     * The Limit error over `maxLimit`. `changedMaximum` (the limit still equals the stored one) adds
     * that the maximum changed after the rule was saved.
     */
    public static errorText(maxLimit: number, changedMaximum: boolean): string {
        if (changedMaximum) {
            return `Use ${maxLimit} or less. The maximum changed after this rule was saved.`;
        }
        return `Use ${maxLimit} or less.`;
    }

    /**
     * The Limit error: the bridge wording over the described maximum, else the
     * `limit` prop error.
     */
    public static error(input: ListLimitErrorInput): string | null {
        const { limit, maxLimit, initLimit, errors } = input;
        if (maxLimit > 0 && typeof limit === "number" && limit > maxLimit) {
            return ListLimit.errorText(maxLimit, limit === initLimit);
        }
        return errors.limit ?? null;
    }
}
