/** What a data form keeps in the editor while its node is not selected. */
export interface KeptFormState {
    /** The data keys (for example `["where"]`) a save refuses; they block Save and are focused. */
    unfinished: string[];
    /** The form's own state, handed back as `kept` when the form mounts again. */
    state: unknown;
}
