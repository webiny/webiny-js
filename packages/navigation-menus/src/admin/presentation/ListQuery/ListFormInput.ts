/** What a list data form passes to its presenter's `init` / `update`. */
export interface ListFormInput {
    data: Record<string, unknown>;
    /** Data path (for example "where.AND.0.title") to message. */
    errors: Record<string, string>;
    onChange(data: Record<string, unknown>): void;
    /** Called with `["where"]` while a condition row waits for its value, and with `[]` after. */
    onUnfinished(keys: string[]): void;
    /** A new number on every save: the condition rows show their empty value errors. */
    saveAttempt: number;
}
