export type MenuSourceChangeKind =
    | "added"
    | "moved"
    | "renamed"
    | "relinked"
    | "settings"
    | "removed";

export type MenuNodeSetting = "type" | "expandPlacement" | "openIn" | "hidden";

/** One difference between a copy and its source menu, as "what changed" lists it. */
export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    nodeId: string | null;
    title: string | null;
    /** `null` unless the kind is `settings`. */
    settings: MenuNodeSetting[] | null;
    fieldLabels: string[] | null;
}
