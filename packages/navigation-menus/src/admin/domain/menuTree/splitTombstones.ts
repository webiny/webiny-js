import type { EditorNode } from "./EditorNode.js";

export interface SplitTree {
    tree: EditorNode[];
    tombstones: EditorNode[];
}

/** Removes excluded nodes with their subtrees at any depth; tombstones come in walk order. */
export const splitTombstones = (tree: EditorNode[]): SplitTree => {
    const tombstones: EditorNode[] = [];

    const walk = (nodes: EditorNode[]): EditorNode[] => {
        const kept: EditorNode[] = [];
        for (const node of nodes) {
            if (node.excludedFromSync) {
                tombstones.push(node);
                continue;
            }
            kept.push({ ...node, children: walk(node.children) });
        }
        return kept;
    };

    return { tree: walk(tree), tombstones };
};
