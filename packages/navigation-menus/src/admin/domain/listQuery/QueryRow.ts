export type ConditionValue = string | number | boolean | null | Array<string | number>;

export type ConditionMatch = "all" | "any";

export type QueryRowUnavailable = "field" | "operator" | null;

/** One condition of the builder. */
export interface QueryRow {
    key: string;
    fieldId: string;
    /** A server operator, `"empty"` or `"not_empty"`. */
    operator: string;
    value: ConditionValue;
    /** Set by the editor: an unfilled row is left out of `where`. A read row is always filled. */
    filled: boolean;
    unavailable: QueryRowUnavailable;
    /** Added by "Add condition" and not edited since: it never blocks a save and is dropped on one. */
    untouched?: boolean;
    /**
     * The editor's last input, kept so a half-typed value (one number of a pair, a refused list)
     * stays visible while the row is not filled. Never written.
     */
    input?: unknown;
}
