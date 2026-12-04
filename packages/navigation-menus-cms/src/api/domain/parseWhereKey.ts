/** Longest first, so `not_contains` wins over `contains`. */
export const WHERE_OPERATORS = [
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

export interface ParsedWhereKey {
    fieldId: string;
    operator: string;
}

export const parseWhereKey = (key: string, fieldIds: Set<string>): ParsedWhereKey | null => {
    if (fieldIds.has(key)) {
        return { fieldId: key, operator: "eq" };
    }
    for (const operator of WHERE_OPERATORS) {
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
};
