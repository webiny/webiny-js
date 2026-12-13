import type { QueryFieldValueType } from "./QueryField.js";

// Placeholders except "is", "is not", "is any of", "starts with", "contains", "after", "before" (Decision 8).
const LABELS: Record<string, string> = {
    eq: "is",
    not: "is not",
    in: "is any of",
    not_in: "is none of",
    contains: "contains",
    not_contains: "does not contain",
    startsWith: "starts with",
    not_startsWith: "does not start with",
    empty: "is empty",
    not_empty: "is not empty",
    lt: "less than",
    lte: "at most",
    gt: "more than",
    gte: "at least",
    between: "between",
    not_between: "not between"
};

// `eq` compares a full timestamp, so not "on".
const DATE_LABELS: Record<string, string> = {
    lt: "before",
    lte: "on or before",
    gt: "after",
    gte: "on or after",
    eq: "is exactly",
    not: "is not exactly"
};

// A date-only value is a day, so `eq` is "on".
const DATE_ONLY_LABELS: Record<string, string> = {
    lt: "before",
    lte: "on or before",
    gt: "after",
    gte: "on or after",
    eq: "on",
    not: "not on"
};

/** The operator's label for a field type; an unknown operator shows its key. */
export const operatorLabel = (valueType: QueryFieldValueType, operator: string): string => {
    if (valueType === "date" && DATE_LABELS[operator]) {
        return DATE_LABELS[operator];
    }
    if (valueType === "dateOnly" && DATE_ONLY_LABELS[operator]) {
        return DATE_ONLY_LABELS[operator];
    }
    return LABELS[operator] ?? operator;
};
