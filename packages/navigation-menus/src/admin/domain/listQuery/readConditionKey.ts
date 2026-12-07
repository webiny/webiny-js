import type { QueryField } from "./QueryField.js";
import type { ConditionValue } from "./QueryRow.js";
import type { ParsedConditionKey } from "./parseConditionKey.js";
import { parseConditionKey } from "./parseConditionKey.js";
import { rowUnavailable } from "./rowUnavailable.js";

/**
 * Parses a stored key with its value: `null` under an `eq` key reads as `"empty"` and under a
 * `_not` key as `"not_empty"`, whatever `emptyOperators` says; availability follows the field.
 */
export const readConditionKey = (
    key: string,
    value: ConditionValue,
    fields: QueryField[]
): ParsedConditionKey => {
    const parsed = parseConditionKey(key, fields);
    if (value !== null || (parsed.operator !== "eq" && parsed.operator !== "not")) {
        return parsed;
    }
    const operator = parsed.operator === "eq" ? "empty" : "not_empty";
    if (parsed.unavailable === "field") {
        return { fieldId: parsed.fieldId, operator, unavailable: "field" };
    }
    const unavailable = rowUnavailable(parsed.fieldId, operator, fields);
    return { fieldId: parsed.fieldId, operator, unavailable };
};
