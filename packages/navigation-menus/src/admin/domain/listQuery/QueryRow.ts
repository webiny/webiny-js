export type ConditionValue = string | number | boolean | null | Array<string | number>;

export type ConditionMatch = "all" | "any";

export type QueryRowUnavailable = "field" | "operator" | null;

export interface QueryRow {
    key: string;
    fieldId: string;
    operator: string;
    value: ConditionValue;
    filled: boolean;
    unavailable: QueryRowUnavailable;
    untouched?: boolean;
    // Keeps a half-typed value visible while the row is not filled. Never written.
    input?: unknown;
}
