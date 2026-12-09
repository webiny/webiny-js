import { parseLimitText } from "./parseLimitText.js";

/**
 * The form data with the typed limit written (removed when the text is not a limit), or `null`
 * when the stored limit does not change.
 */
export const withLimitText = (
    data: Record<string, unknown>,
    text: string
): Record<string, unknown> | null => {
    const limit = parseLimitText(text);
    if (limit === data.limit) {
        return null;
    }
    const next = { ...data };
    if (limit === undefined) {
        delete next.limit;
    } else {
        next.limit = limit;
    }
    return next;
};
