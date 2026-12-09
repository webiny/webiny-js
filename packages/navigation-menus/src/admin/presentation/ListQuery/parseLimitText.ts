const INTEGER_TEXT = /^-?\d+$/;

/**
 * The limit to store, or `undefined` for an empty, non-integer or below-one text (the key is
 * removed and the server default applies).
 */
export const parseLimitText = (text: string): number | undefined => {
    const trimmed = text.trim();
    if (!INTEGER_TEXT.test(trimmed)) {
        return undefined;
    }
    const limit = Number(trimmed);
    return limit >= 1 ? limit : undefined;
};
