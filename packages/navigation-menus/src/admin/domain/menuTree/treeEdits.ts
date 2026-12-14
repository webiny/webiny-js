import type { EditorNode } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";
import { findNode } from "./treeQueries.js";
import { findPosition } from "./treeQueries.js";

export type EditorNodePatch = Partial<Omit<EditorNode, "id" | "children">>;

const clampIndex = (index: number | undefined, length: number): number => {
    if (index === undefined || index > length) {
        return length;
    }
    return Math.max(index, 0);
};

/** Copies only the path to the node with `id`; everything else is shared. */
const editChildren = (
    tree: EditorNode[],
    parentId: string | null,
    edit: (siblings: EditorNode[]) => EditorNode[]
): EditorNode[] => {
    if (parentId === null) {
        return edit(tree);
    }
    let changed = false;
    const next = tree.map(node => {
        if (node.id === parentId) {
            changed = true;
            return { ...node, children: edit(node.children) };
        }
        const children = editChildren(node.children, parentId, edit);
        if (children === node.children) {
            return node;
        }
        changed = true;
        return { ...node, children };
    });
    return changed ? next : tree;
};

/** Default position: last. An unknown parent leaves the tree unchanged. */
export const insertNode = (
    tree: EditorNode[],
    node: EditorNode,
    parentId: string | null,
    index?: number
): EditorNode[] =>
    editChildren(tree, parentId, siblings => {
        const at = clampIndex(index, siblings.length);
        return [...siblings.slice(0, at), node, ...siblings.slice(at)];
    });

export const removeNode = (tree: EditorNode[], id: string): EditorNode[] => {
    if (!findNode(tree, id)) {
        return tree;
    }
    const remove = (nodes: EditorNode[]): EditorNode[] => {
        if (nodes.some(node => node.id === id)) {
            return nodes.filter(node => node.id !== id);
        }
        let changed = false;
        const next = nodes.map(node => {
            const children = remove(node.children);
            if (children === node.children) {
                return node;
            }
            changed = true;
            return { ...node, children };
        });
        return changed ? next : nodes;
    };
    return remove(tree);
};

/** The node's children go into its parent's list right after it, in order; they keep their ids. */
export const liftChildren = (tree: EditorNode[], id: string): EditorNode[] => {
    const node = findNode(tree, id);
    const position = findPosition(tree, id);
    if (!node || !position || node.children.length === 0) {
        return tree;
    }
    const emptied: EditorNode = { ...node, children: [] };
    return editChildren(tree, position.parentId, siblings => [
        ...siblings.slice(0, position.index),
        emptied,
        ...node.children,
        ...siblings.slice(position.index + 1)
    ]);
};

/** `to.index` counts the siblings without the moved node. */
export const moveNode = (tree: EditorNode[], id: string, to: NodePosition): EditorNode[] => {
    const node = findNode(tree, id);
    if (!node) {
        return tree;
    }
    return insertNode(removeNode(tree, id), node, to.parentId, to.index);
};

/** The node with the patch applied; a key whose patch value is `undefined` is removed. */
const patchNode = (node: EditorNode, patch: EditorNodePatch): EditorNode => {
    const next: EditorNode = { ...node, ...patch };
    for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) {
            delete next[key as keyof EditorNodePatch];
        }
    }
    return next;
};

export const updateNode = (
    tree: EditorNode[],
    id: string,
    patch: EditorNodePatch
): EditorNode[] => {
    let changed = false;
    const walk = (nodes: EditorNode[]): EditorNode[] => {
        const next = nodes.map(node => {
            if (node.id === id) {
                changed = true;
                return patchNode(node, patch);
            }
            const children = walk(node.children);
            return children === node.children ? node : { ...node, children };
        });
        return changed ? next : nodes;
    };
    return walk(tree);
};
