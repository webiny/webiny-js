import type { KeptFormState } from "~/admin/config/KeptFormState.js";

export interface ListFormInput {
    data: Record<string, unknown>;
    errors: Record<string, string>;
    onChange(data: Record<string, unknown>): void;
    onKeep(state: KeptFormState | null): void;
    kept: unknown;
    showUnfinished: boolean;
    saveAttempt: number;
}
