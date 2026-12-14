import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";

/** Trees here never hold tombstones. */
export const findNode = (tree: EditorNode[], id: string): EditorNode | null => {
    for (const node of tree) {
        if (node.id === id) {
            return node;
        }
        const found = findNode(node.children, id);
        if (found) {
            return found;
        }
    }
    return null;
};

export const findPosition = (tree: EditorNode[], id: string): NodePosition | null => {
    const walk = (nodes: EditorNode[], parentId: string | null): NodePosition | null => {
        for (let index = 0; index < nodes.length; index++) {
            if (nodes[index].id === id) {
                return { parentId, index };
            }
            const found = walk(nodes[index].children, nodes[index].id);
            if (found) {
                return found;
            }
        }
        return null;
    };
    return walk(tree, null);
};

/** Ancestors, top first, without the node itself. */
export const nodePath = (tree: EditorNode[], id: string): EditorNode[] => {
    const walk = (nodes: EditorNode[], path: EditorNode[]): EditorNode[] | null => {
        for (const node of nodes) {
            if (node.id === id) {
                return path;
            }
            const found = walk(node.children, [...path, node]);
            if (found) {
                return found;
            }
        }
        return null;
    };
    return walk(tree, []) ?? [];
};

/** Top level = 1; 0 when the node is not in the tree. */
export const depthOf = (tree: EditorNode[], id: string): number => {
    if (!findNode(tree, id)) {
        return 0;
    }
    return nodePath(tree, id).length + 1;
};

/** A leaf = 1. */
export const subtreeHeight = (node: EditorNode): number => {
    let deepest = 0;
    for (const child of node.children) {
        deepest = Math.max(deepest, subtreeHeight(child));
    }
    return deepest + 1;
};

export const countDescendants = (node: EditorNode): number => {
    let count = 0;
    for (const child of node.children) {
        count += 1 + countDescendants(child);
    }
    return count;
};

export const countNodes = (tree: EditorNode[]): number => {
    let count = 0;
    for (const node of tree) {
        count += 1 + countDescendants(node);
    }
    return count;
};

export const listNodesInOrder = (tree: EditorNode[], kinds: NodeKindResolver): EditorNode[] => {
    const result: EditorNode[] = [];
    const walk = (nodes: EditorNode[]): void => {
        for (const node of nodes) {
            if (kinds.expands(node.type)) {
                result.push(node);
            }
            walk(node.children);
        }
    };
    walk(tree);
    return result;
};

export const countListNodes = (tree: EditorNode[], kinds: NodeKindResolver): number =>
    listNodesInOrder(tree, kinds).length;

/**
 * Ids of the visible hand-made rows in display order. Children of a collapsed
 * node are absent. With a filter only listed ids appear, and expansion is
 * ignored: a search result reveals its matches through collapsed ancestors.
 */
export const visibleOrder = (
    tree: EditorNode[],
    expanded: ReadonlySet<string>,
    filterIds: ReadonlySet<string> | null
): string[] => {
    const result: string[] = [];
    const walk = (nodes: EditorNode[]): void => {
        for (const node of nodes) {
            if (filterIds && !filterIds.has(node.id)) {
                continue;
            }
            result.push(node.id);
            if (filterIds || expanded.has(node.id)) {
                walk(node.children);
            }
        }
    };
    walk(tree);
    return result;
};
