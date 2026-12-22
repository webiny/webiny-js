export interface EditorNode {
    id: string;
    type: string;
    title?: string;
    hidden?: boolean;
    openIn?: "self" | "blank";
    data: Record<string, unknown>;
    /** The target's title as picked; display only, never an unsaved change on its own. */
    targetTitle?: string;
    overrides?: Record<string, unknown>;
    extensions: Record<string, unknown>;
    expandPlacement?: "children" | "inline";
    children: EditorNode[];
    sourceNodeId?: string;
    changedBySync?: boolean;
    sourceTitleBefore?: string;
    sourceTextHash?: string;
    movedBySync?: boolean;
    excludedFromSync?: boolean;
    /** On a tombstone only: restored, the next sync adds its source node back. */
    restorePending?: true;
    needsTranslation?: boolean;
    missingTranslation?: boolean;
}

/** What the tree needs to know about a node's type. */
export interface NodeKindResolver {
    isKnown(type: string): boolean;
    expands(type: string): boolean;
}

/** `parentId` null means the top level. */
export interface NodePosition {
    parentId: string | null;
    index: number;
}
