import type { EditorNode } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";
import { EditorTree } from "./EditorTree.js";

export type EditorNodePatch = Partial<Omit<EditorNode, "id" | "children">>;

type SiblingsEdit = (siblings: EditorNode[]) => EditorNode[];

/** Edits of the editor's menu tree; each returns a new tree that shares the unchanged nodes. */
export class EditorTreeEdits {
    /** Default position: last. An unknown parent leaves the tree unchanged. */
    static insertNode(
        tree: EditorNode[],
        node: EditorNode,
        parentId: string | null,
        index?: number
    ): EditorNode[] {
        return EditorTreeEdits.editChildren(tree, parentId, siblings => {
            const at = EditorTreeEdits.clampIndex(index, siblings.length);
            return [...siblings.slice(0, at), node, ...siblings.slice(at)];
        });
    }

    static removeNode(tree: EditorNode[], id: string): EditorNode[] {
        if (!EditorTree.findNode(tree, id)) {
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
    }

    /** The node's children go into its parent's list right after it, in order; they keep their ids. */
    static liftChildren(tree: EditorNode[], id: string): EditorNode[] {
        const node = EditorTree.findNode(tree, id);
        const position = EditorTree.findPosition(tree, id);
        if (!node || !position || node.children.length === 0) {
            return tree;
        }
        const emptied: EditorNode = { ...node, children: [] };
        return EditorTreeEdits.editChildren(tree, position.parentId, siblings => [
            ...siblings.slice(0, position.index),
            emptied,
            ...node.children,
            ...siblings.slice(position.index + 1)
        ]);
    }

    /** `to.index` counts the siblings without the moved node. */
    static moveNode(tree: EditorNode[], id: string, to: NodePosition): EditorNode[] {
        const node = EditorTree.findNode(tree, id);
        if (!node) {
            return tree;
        }
        const without = EditorTreeEdits.removeNode(tree, id);
        return EditorTreeEdits.insertNode(without, node, to.parentId, to.index);
    }

    static updateNode(tree: EditorNode[], id: string, patch: EditorNodePatch): EditorNode[] {
        const walk = (nodes: EditorNode[]): EditorNode[] => {
            let changed = false;
            const next = nodes.map(node => {
                if (node.id === id) {
                    changed = true;
                    return EditorTreeEdits.patchNode(node, patch);
                }
                const children = walk(node.children);
                if (children === node.children) {
                    return node;
                }
                changed = true;
                return { ...node, children };
            });
            return changed ? next : nodes;
        };
        return walk(tree);
    }

    private static clampIndex(index: number | undefined, length: number): number {
        if (index === undefined || index > length) {
            return length;
        }
        return Math.max(index, 0);
    }

    /** Copies only the path to the node with `id`; everything else is shared. */
    private static editChildren(
        tree: EditorNode[],
        parentId: string | null,
        edit: SiblingsEdit
    ): EditorNode[] {
        if (parentId === null) {
            return edit(tree);
        }
        let changed = false;
        const next = tree.map(node => {
            if (node.id === parentId) {
                changed = true;
                return { ...node, children: edit(node.children) };
            }
            const children = EditorTreeEdits.editChildren(node.children, parentId, edit);
            if (children === node.children) {
                return node;
            }
            changed = true;
            return { ...node, children };
        });
        return changed ? next : tree;
    }

    /** The node with the patch applied; a key whose patch value is `undefined` is removed. */
    private static patchNode(node: EditorNode, patch: EditorNodePatch): EditorNode {
        const next: EditorNode = { ...node, ...patch };
        for (const [key, value] of Object.entries(patch)) {
            if (value === undefined && EditorTreeEdits.isPatchKey(key, patch)) {
                delete next[key];
            }
        }
        return next;
    }

    private static isPatchKey(key: string, patch: EditorNodePatch): key is keyof EditorNodePatch {
        return key in patch;
    }
}
