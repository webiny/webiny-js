export interface ParsedWhereKey {
    fieldId: string;
    operator: string;
}

/** A key of a stored `where`: a field id, optionally followed by `_<operator>`. */
export class WhereKey {
    /** Longest first, so `not_contains` wins over `contains`. */
    static readonly OPERATORS = [
        "not_startsWith",
        "not_contains",
        "not_between",
        "startsWith",
        "contains",
        "between",
        "not_in",
        "not",
        "lte",
        "gte",
        "lt",
        "gt",
        "in"
    ];

    static parse(key: string, fieldIds: Set<string>): ParsedWhereKey | null {
        if (fieldIds.has(key)) {
            return { fieldId: key, operator: "eq" };
        }
        for (const operator of WhereKey.OPERATORS) {
            const suffix = `_${operator}`;
            if (!key.endsWith(suffix)) {
                continue;
            }
            const fieldId = key.slice(0, -suffix.length);
            if (fieldIds.has(fieldId)) {
                return { fieldId, operator };
            }
        }
        return null;
    }

    /** The key without a trailing known operator suffix or `_ASC` / `_DESC`; the raw key when none matches. */
    static stripOperator(key: string): string {
        for (const operator of [...WhereKey.OPERATORS, "ASC", "DESC"]) {
            const suffix = `_${operator}`;
            if (key.endsWith(suffix) && key.length > suffix.length) {
                return key.slice(0, -suffix.length);
            }
        }
        return key;
    }
}
