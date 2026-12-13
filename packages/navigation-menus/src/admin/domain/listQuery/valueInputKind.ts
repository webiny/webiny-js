import type { QueryField } from "./QueryField.js";

export type ValueInputKind =
    | "none"
    | "text"
    | "number"
    | "boolean"
    | "choice"
    | "choiceList"
    | "textList"
    | "numberList"
    | "numberPair"
    | "date"
    | "dateTime";

const LIST_OPERATORS = ["in", "not_in"];
const PAIR_OPERATORS = ["between", "not_between"];
const DATE_RANGE_OPERATORS = ["lt", "lte", "gt", "gte"];

/** Which value input a field and operator take. */
export const valueInputKind = (field: QueryField, operator: string): ValueInputKind => {
    if (operator === "empty" || operator === "not_empty") {
        return "none";
    }
    if (LIST_OPERATORS.includes(operator)) {
        if (field.valueType === "choice") {
            return "choiceList";
        }
        return field.valueType === "number" ? "numberList" : "textList";
    }
    if (PAIR_OPERATORS.includes(operator)) {
        return "numberPair";
    }
    if (field.valueType === "date") {
        return DATE_RANGE_OPERATORS.includes(operator) ? "date" : "dateTime";
    }
    if (field.valueType === "dateOnly") {
        return "date";
    }
    return field.valueType;
};
