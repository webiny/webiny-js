import { WHERE_OPERATORS } from "./parseWhereKey.js";

/** The key without a trailing known operator suffix or `_ASC` / `_DESC`; the raw key when none matches. */
export const stripWhereKeyOperator = (key: string): string => {
    for (const operator of [...WHERE_OPERATORS, "ASC", "DESC"]) {
        const suffix = `_${operator}`;
        if (key.endsWith(suffix) && key.length > suffix.length) {
            return key.slice(0, -suffix.length);
        }
    }
    return key;
};
