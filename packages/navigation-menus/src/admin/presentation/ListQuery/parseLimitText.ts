const INTEGER_TEXT = /^-?\d+$/;

/** The limit to store, or `undefined` for an empty or non-integer text (the key is removed). */
export const parseLimitText = (text: string): number | undefined => {
    const trimmed = text.trim();
    if (!INTEGER_TEXT.test(trimmed)) {
        return undefined;
    }
    return Number(trimmed);
};
