import type { FormModel } from "@webiny/app-admin";

/**
 * What the tools need from the entry editor. Kept narrow so the tools can be tested with a form and
 * no editor. Values change the way the inputs change them, so the form validates, marks itself
 * dirty and shows the change at once.
 */
export interface EntryEditorAccess {
    /** The form of the entry open in the editor. */
    form(): FormModel.FormVM;
    /** Turns `{ tool, params }` envelopes into values: Lexical state, file references. */
    resolveValues(value: Record<string, unknown>): Promise<Record<string, unknown>>;
    /** The envelopes `resolveValues` understands, as the model needs to write them. */
    valueTools(): unknown[];
}
