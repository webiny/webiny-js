import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";

type NodeComparison = (a: EditorNode, b: EditorNode) => boolean;

// Keyed by every field, so a new one does not compile until it is compared.
type NodeComparisons = Record<Exclude<keyof EditorNode, "targetTitle">, NodeComparison>;

export interface SplitTree {
    tree: EditorNode[];
    tombstones: EditorNode[];
}

/** Reads over the editor's menu tree. Trees here never hold tombstones. */
export class EditorTree {
    static findNode(tree: EditorNode[], id: string): EditorNode | null {
        for (const node of tree) {
            if (node.id === id) {
                return node;
            }
            const found = EditorTree.findNode(node.children, id);
            if (found) {
                return found;
            }
        }
        return null;
    }

    static findPosition(tree: EditorNode[], id: string): NodePosition | null {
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
    }

    /** Ancestors, top first, without the node itself. */
    static nodePath(tree: EditorNode[], id: string): EditorNode[] {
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
    }

    /** Top level = 1; 0 when the node is not in the tree. */
    static depthOf(tree: EditorNode[], id: string): number {
        if (!EditorTree.findNode(tree, id)) {
            return 0;
        }
        return EditorTree.nodePath(tree, id).length + 1;
    }

    /** A leaf = 1. */
    static subtreeHeight(node: EditorNode): number {
        let deepest = 0;
        for (const child of node.children) {
            deepest = Math.max(deepest, EditorTree.subtreeHeight(child));
        }
        return deepest + 1;
    }

    static countDescendants(node: EditorNode): number {
        let count = 0;
        for (const child of node.children) {
            count += 1 + EditorTree.countDescendants(child);
        }
        return count;
    }

    static countNodes(tree: EditorNode[]): number {
        let count = 0;
        for (const node of tree) {
            count += 1 + EditorTree.countDescendants(node);
        }
        return count;
    }

    static listNodesInOrder(tree: EditorNode[], kinds: NodeKindResolver): EditorNode[] {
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
    }

    static countListNodes(tree: EditorNode[], kinds: NodeKindResolver): number {
        return EditorTree.listNodesInOrder(tree, kinds).length;
    }

    /**
     * Ids of the visible hand-made rows in display order. Children of a collapsed
     * node are absent. With a filter only listed ids appear, and expansion is
     * ignored: a search result reveals its matches through collapsed ancestors.
     */
    static visibleOrder(
        tree: EditorNode[],
        expanded: ReadonlySet<string>,
        filterIds: ReadonlySet<string> | null
    ): string[] {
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
    }

    /** A known type that does not expand. */
    static canHaveChildren(node: EditorNode, kinds: NodeKindResolver): boolean {
        return kinds.isKnown(node.type) && !kinds.expands(node.type);
    }

    // An absent field equals its default. A target title alone is not a change.
    private static readonly COMPARISONS: NodeComparisons = {
        id: (a, b) => a.id === b.id,
        type: (a, b) => a.type === b.type,
        title: (a, b) => (a.title ?? "") === (b.title ?? ""),
        hidden: (a, b) => (a.hidden ?? false) === (b.hidden ?? false),
        openIn: (a, b) => (a.openIn ?? "self") === (b.openIn ?? "self"),
        data: (a, b) => EditorTree.sameValue(a.data, b.data),
        overrides: (a, b) => EditorTree.sameValue(a.overrides ?? {}, b.overrides ?? {}),
        extensions: (a, b) => EditorTree.sameValue(a.extensions, b.extensions),
        expandPlacement: (a, b) =>
            (a.expandPlacement ?? "children") === (b.expandPlacement ?? "children"),
        children: (a, b) => EditorTree.sameTrees(a.children, b.children),
        sourceNodeId: (a, b) => a.sourceNodeId === b.sourceNodeId,
        changedBySync: (a, b) => (a.changedBySync ?? false) === (b.changedBySync ?? false),
        sourceTitleBefore: (a, b) => a.sourceTitleBefore === b.sourceTitleBefore,
        sourceTextHash: (a, b) => a.sourceTextHash === b.sourceTextHash,
        movedBySync: (a, b) => (a.movedBySync ?? false) === (b.movedBySync ?? false),
        excludedFromSync: (a, b) => (a.excludedFromSync ?? false) === (b.excludedFromSync ?? false),
        restorePending: (a, b) => (a.restorePending ?? false) === (b.restorePending ?? false),
        needsTranslation: (a, b) => (a.needsTranslation ?? false) === (b.needsTranslation ?? false),
        missingTranslation: (a, b) =>
            (a.missingTranslation ?? false) === (b.missingTranslation ?? false)
    };

    // Target titles aside: whether saving either tree would store the same menu.
    static sameTrees(a: EditorNode[], b: EditorNode[]): boolean {
        if (a === b) {
            return true;
        }
        if (a.length !== b.length) {
            return false;
        }
        return a.every((node, index) => EditorTree.sameNode(node, b[index]));
    }

    private static sameNode(a: EditorNode, b: EditorNode): boolean {
        if (a === b) {
            return true;
        }
        const comparisons = Object.values(EditorTree.COMPARISONS);
        return comparisons.every(same => same(a, b));
    }

    // As the save sends it: a key holding `undefined` is the same as no key.
    private static sameValue(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }
        if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
            return false;
        }
        if (Array.isArray(a) !== Array.isArray(b)) {
            return false;
        }
        const left = a as Record<string, unknown>;
        const right = b as Record<string, unknown>;
        const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
        return [...keys].every(key => EditorTree.sameValue(left[key], right[key]));
    }

    /** Removes excluded nodes with their subtrees at any depth; tombstones come in walk order. */
    static splitTombstones(tree: EditorNode[]): SplitTree {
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
    }
}
