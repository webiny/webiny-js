/** The `where` key of a row: `eq` and `"empty"` are the bare field id, `"not_empty"` is `_not`. */
export const conditionKey = (fieldId: string, operator: string): string => {
    if (operator === "eq" || operator === "empty") {
        return fieldId;
    }
    if (operator === "not_empty") {
        return `${fieldId}_not`;
    }
    return `${fieldId}_${operator}`;
};
