import type { KeptFormState } from "~/admin/config/KeptFormState.js";

/** What a list data form passes to its presenter's `init` / `update`. */
export interface ListFormInput {
    data: Record<string, unknown>;
    /** Data path (for example "where.AND.0.title") to message. */
    errors: Record<string, string>;
    onChange(data: Record<string, unknown>): void;
    /** `NodeDataFormProps.onKeep`. */
    onKeep(state: KeptFormState | null): void;
    /** `NodeDataFormProps.kept`. */
    kept: unknown;
    /** `NodeDataFormProps.showUnfinished`. */
    showUnfinished: boolean;
    /** A new number on every save: the condition rows show their empty value errors. */
    saveAttempt: number;
}
