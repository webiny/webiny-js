import stableStringify from "fast-json-stable-stringify";

/** Compares by content; `undefined` and `null` are the same "no filter". */
export const whereKey = (where: unknown): string => {
    return stableStringify(where ?? null);
};
