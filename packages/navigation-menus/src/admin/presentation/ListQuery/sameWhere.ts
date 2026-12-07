import { whereKey } from "./whereKey.js";

/** Whether two `where` values are the same filter (key order ignored, no filter as `null`). */
export const sameWhere = (a: unknown, b: unknown): boolean => {
    return whereKey(a) === whereKey(b);
};
