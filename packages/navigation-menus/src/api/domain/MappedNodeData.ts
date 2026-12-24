export interface MappedNode {
    data: Record<string, unknown>;
    title?: string;
}

// Null means no equivalent in the language.
export type MappedNodeData = Map<string, MappedNode | null>;
