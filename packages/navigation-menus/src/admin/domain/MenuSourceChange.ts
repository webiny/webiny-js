export type MenuSourceChangeKind = "added" | "moved" | "renamed" | "relinked" | "removed";

/** One difference between a copy and its source menu, as "what changed" lists it. */
export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    nodeId: string | null;
    title: string | null;
}
