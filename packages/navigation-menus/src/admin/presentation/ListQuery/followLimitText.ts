import { limitToText } from "./limitToText.js";
import { parseLimitText } from "./parseLimitText.js";

/**
 * The Limit field text after new props: the typed text while it still means the stored limit
 * (so "0" or "" stays as typed), else the stored limit as text.
 */
export const followLimitText = (text: string, limit: unknown): string => {
    return parseLimitText(text) === limit ? text : limitToText(limit);
};
