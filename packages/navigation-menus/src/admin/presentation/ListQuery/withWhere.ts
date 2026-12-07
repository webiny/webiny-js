import { sameWhere } from "./sameWhere.js";

/**
 * The form data with `where` written (removed for `undefined`), or `null` when the data already
 * holds the same filter, so nothing is written.
 */
export const withWhere = (
    data: Record<string, unknown>,
    where: Record<string, unknown> | undefined
): Record<string, unknown> | null => {
    if (sameWhere(where, data.where)) {
        return null;
    }
    const next = { ...data };
    if (where === undefined) {
        delete next.where;
    } else {
        next.where = where;
    }
    return next;
};
