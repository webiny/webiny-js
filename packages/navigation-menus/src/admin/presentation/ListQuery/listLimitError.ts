import { limitErrorText } from "./limitErrorText.js";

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

/**
 * The Limit error: the bridge wording over the described maximum (Decision 10), else the
 * `limit` prop error.
 */
export const listLimitError = (input: ListLimitErrorInput): string | null => {
    const { limit, maxLimit, initLimit, errors } = input;
    if (maxLimit > 0 && typeof limit === "number" && limit > maxLimit) {
        return limitErrorText(maxLimit, limit === initLimit);
    }
    return errors.limit ?? null;
};
