import type { QueryField } from "./QueryField.js";
import type { ConditionValue } from "./QueryRow.js";
import type { QueryRowUnavailable } from "./QueryRow.js";
import { RowAvailability } from "./RowAvailability.js";
import { WHERE_OPERATORS } from "./whereOperators.js";

export interface ParsedConditionKey {
    fieldId: string;
    operator: string;
    unavailable: QueryRowUnavailable;
}

/** The `where` key of a condition row: the field id with the operator suffix. */
export class ConditionKey {
    /** The `where` key of a row: `eq` and `"empty"` are the bare field id, `"not_empty"` is `_not`. */
    static of(fieldId: string, operator: string): string {
        if (operator === "eq" || operator === "empty") {
            return fieldId;
        }
        if (operator === "not_empty") {
            return `${fieldId}_not`;
        }
        return `${fieldId}_${operator}`;
    }

    /**
     * Mirrors the server: an exact known field id first (`eq`), then the operator suffixes, longest
     * first, against known fields. A key of no known field is split with the same suffix list and
     * marked `unavailable: "field"`.
     */
    static parse(key: string, fields: QueryField[]): ParsedConditionKey {
        const exact = fields.find(field => field.id === key);
        if (exact) {
            return {
                fieldId: key,
                operator: "eq",
                unavailable: ConditionKey.operatorState(exact, "eq")
            };
        }
        for (const operator of WHERE_OPERATORS) {
            const suffix = `_${operator}`;
            if (!key.endsWith(suffix)) {
                continue;
            }
            const fieldId = key.slice(0, -suffix.length);
            const field = fields.find(item => item.id === fieldId);
            if (field) {
                return {
                    fieldId,
                    operator,
                    unavailable: ConditionKey.operatorState(field, operator)
                };
            }
        }
        for (const operator of WHERE_OPERATORS) {
            const suffix = `_${operator}`;
            if (key.length > suffix.length && key.endsWith(suffix)) {
                return { fieldId: key.slice(0, -suffix.length), operator, unavailable: "field" };
            }
        }
        return { fieldId: key, operator: "eq", unavailable: "field" };
    }

    /**
     * Parses a stored key with its value: `null` under an `eq` key reads as `"empty"` and under a
     * `_not` key as `"not_empty"`, whatever `emptyOperators` says; availability follows the field.
     */
    static read(key: string, value: ConditionValue, fields: QueryField[]): ParsedConditionKey {
        const parsed = ConditionKey.parse(key, fields);
        if (value !== null || (parsed.operator !== "eq" && parsed.operator !== "not")) {
            return parsed;
        }
        const operator = parsed.operator === "eq" ? "empty" : "not_empty";
        if (parsed.unavailable === "field") {
            return { fieldId: parsed.fieldId, operator, unavailable: "field" };
        }
        const unavailable = RowAvailability.of(parsed.fieldId, operator, fields);
        return { fieldId: parsed.fieldId, operator, unavailable };
    }

    private static operatorState(field: QueryField, operator: string): QueryRowUnavailable {
        return field.operators.includes(operator) ? null : "operator";
    }
}
