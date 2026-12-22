export interface MappedNode {
    data: Record<string, unknown>;
    title?: string;
}

/** Source node id → the node in the language; null = no equivalent. */
export type MappedNodeData = Map<string, MappedNode | null>;
