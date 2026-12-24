export type MenuSourceChangeKind =
    | "added"
    | "moved"
    | "renamed"
    | "relinked"
    | "settings"
    | "removed";

export type MenuNodeSetting = "type" | "expandPlacement" | "openIn" | "hidden";

export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    nodeId: string | null;
    title: string | null;
    settings: MenuNodeSetting[] | null;
    fieldLabels: string[] | null;
}
