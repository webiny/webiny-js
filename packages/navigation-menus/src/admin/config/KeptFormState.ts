/** What a data form keeps in the editor while its node is not selected. */
export interface KeptFormState {
    // Data keys (e.g. `["where"]`) that block Save and are focused.
    unfinished: string[];
    state: unknown;
}
