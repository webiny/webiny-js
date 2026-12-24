export interface EditorNode {
    id: string;
    type: string;
    title?: string;
    hidden?: boolean;
    openIn?: "self" | "blank";
    data: Record<string, unknown>;
    // Display only, never an unsaved change on its own.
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
    // On a tombstone only: restored, the next sync adds its source node back.
    restorePending?: true;
    needsTranslation?: boolean;
    missingTranslation?: boolean;
}

export interface NodeKindResolver {
    isKnown(type: string): boolean;
    expands(type: string): boolean;
}

export interface NodePosition {
    parentId: string | null;
    index: number;
}
