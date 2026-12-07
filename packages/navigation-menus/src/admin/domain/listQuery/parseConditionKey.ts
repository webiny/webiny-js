import type { QueryField } from "./QueryField.js";
import type { QueryRowUnavailable } from "./QueryRow.js";
import { WHERE_OPERATORS } from "./whereOperators.js";

export interface ParsedConditionKey {
    fieldId: string;
    operator: string;
    unavailable: QueryRowUnavailable;
}

const operatorState = (field: QueryField, operator: string): QueryRowUnavailable => {
    return field.operators.includes(operator) ? null : "operator";
};

/**
 * Mirrors the server: an exact known field id first (`eq`), then the operator suffixes, longest
 * first, against known fields. A key of no known field is split with the same suffix list and
 * marked `unavailable: "field"`.
 */
export const parseConditionKey = (key: string, fields: QueryField[]): ParsedConditionKey => {
    const exact = fields.find(field => field.id === key);
    if (exact) {
        return { fieldId: key, operator: "eq", unavailable: operatorState(exact, "eq") };
    }
    for (const operator of WHERE_OPERATORS) {
        const suffix = `_${operator}`;
        if (!key.endsWith(suffix)) {
            continue;
        }
        const fieldId = key.slice(0, -suffix.length);
        const field = fields.find(item => item.id === fieldId);
        if (field) {
            return { fieldId, operator, unavailable: operatorState(field, operator) };
        }
    }
    for (const operator of WHERE_OPERATORS) {
        const suffix = `_${operator}`;
        if (key.length > suffix.length && key.endsWith(suffix)) {
            return { fieldId: key.slice(0, -suffix.length), operator, unavailable: "field" };
        }
    }
    return { fieldId: key, operator: "eq", unavailable: "field" };
};
