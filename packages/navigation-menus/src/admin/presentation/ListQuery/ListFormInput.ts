/** What a list data form passes to its presenter's `init` / `update`. */
export interface ListFormInput {
    data: Record<string, unknown>;
    /** Data path (for example "where.AND.0.title") to message. */
    errors: Record<string, string>;
    onChange(data: Record<string, unknown>): void;
}
