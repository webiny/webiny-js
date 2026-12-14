/** The label of a node override row, in the parts the sentences need. */
export interface OverrideLabelParts {
    /** The label of the field: "Entry URL". */
    field: string;
    /** The label of the segment the key is for, the model name: "Article"; null without one. */
    segment: string | null;
}
