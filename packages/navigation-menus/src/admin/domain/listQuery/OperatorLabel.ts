import type { QueryFieldValueType } from "./QueryField.js";

/** The label of a condition operator for a field type; an unknown operator shows its key. */
export class OperatorLabel {
    private static readonly LABELS: Record<string, string> = {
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
    private static readonly DATE_LABELS: Record<string, string> = {
        lt: "before",
        lte: "on or before",
        gt: "after",
        gte: "on or after",
        eq: "is exactly",
        not: "is not exactly"
    };

    // A date-only value is a day, so `eq` is "on".
    private static readonly DATE_ONLY_LABELS: Record<string, string> = {
        lt: "before",
        lte: "on or before",
        gt: "after",
        gte: "on or after",
        eq: "on",
        not: "not on"
    };

    static of(valueType: QueryFieldValueType, operator: string): string {
        if (valueType === "date" && OperatorLabel.DATE_LABELS[operator]) {
            return OperatorLabel.DATE_LABELS[operator];
        }
        if (valueType === "dateOnly" && OperatorLabel.DATE_ONLY_LABELS[operator]) {
            return OperatorLabel.DATE_ONLY_LABELS[operator];
        }
        return OperatorLabel.LABELS[operator] ?? operator;
    }
}
