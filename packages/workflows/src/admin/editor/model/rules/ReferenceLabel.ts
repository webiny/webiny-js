export type ReferenceKind = "user" | "team" | "folder";

export type ReferenceState = "found" | "deleted" | "restricted";

export interface ReferenceLabel {
    id: string;
    label: string;
    state: ReferenceState;
}
