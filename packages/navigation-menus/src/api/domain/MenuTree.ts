import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuNodeSyncFields } from "./MenuNodeSyncFields.js";
import { MenuValue } from "./MenuValue.js";

export type NodeVisitor = (
    node: NavigationMenuNode,
    depth: number,
    parent: NavigationMenuNode | null
) => void;

/** Reads over a menu tree: walking, flattening, finding and comparing its nodes. */
export class MenuTree {
    static walk(tree: NavigationMenuNode[], visit: NodeVisitor): void {
        MenuTree.walkLevel(tree, 1, null, visit);
    }

    static flatten(tree: NavigationMenuNode[]): NavigationMenuNode[] {
        const result: NavigationMenuNode[] = [];
        MenuTree.walk(tree, node => {
            result.push(node);
        });
        return result;
    }

    // Without tombstones (`excludedFromSync`) and their subtrees, which no build renders.
    static flattenIncluded(tree: NavigationMenuNode[]): NavigationMenuNode[] {
        const result: NavigationMenuNode[] = [];
        for (const node of tree) {
            if (node.excludedFromSync) {
                continue;
            }
            const children = MenuTree.flattenIncluded(node.children);
            result.push(node, ...children);
        }
        return result;
    }

    static find(tree: NavigationMenuNode[], id: string): NavigationMenuNode | undefined {
        return MenuTree.flatten(tree).find(node => node.id === id);
    }

    static changedNodeIds(before: NavigationMenuNode[], after: NavigationMenuNode[]): string[] {
        const previous = new Map<string, NavigationMenuNode>();
        for (const node of MenuTree.flatten(before)) {
            previous.set(node.id, node);
        }
        const changed: string[] = [];
        for (const node of MenuTree.flatten(after)) {
            const old = previous.get(node.id);
            if (!old || old.type !== node.type || !MenuValue.equals(old.data, node.data)) {
                changed.push(node.id);
            }
        }
        return changed;
    }

    /** The tree without `targetTitle` at any depth, for comparing and hashing trees. */
    static withoutTargetTitles(tree: NavigationMenuNode[]): NavigationMenuNode[] {
        return tree.map(node => {
            const { targetTitle: _targetTitle, ...kept } = node;
            return { ...kept, children: MenuTree.withoutTargetTitles(node.children) };
        });
    }

    /** The tree as a source for language copies: tombstones dropped, sync fields stripped. */
    static toSourceTree(tree: NavigationMenuNode[]): NavigationMenuNode[] {
        const result: NavigationMenuNode[] = [];
        for (const node of tree) {
            if (node.excludedFromSync) {
                continue;
            }
            const stripped = MenuNodeSyncFields.strip(node);
            result.push({ ...stripped, children: MenuTree.toSourceTree(node.children) });
        }
        return result;
    }

    /**
     * Source node id → the copy node linked to it: the first one in tree order, tombstones skipped.
     * A second node linked to the same source node counts as copy-only.
     */
    static linkedCopyNodes(copyTree: NavigationMenuNode[]): Map<string, NavigationMenuNode> {
        const linked = new Map<string, NavigationMenuNode>();
        MenuTree.walk(copyTree, node => {
            if (node.excludedFromSync || node.sourceNodeId === undefined) {
                return;
            }
            if (!linked.has(node.sourceNodeId)) {
                linked.set(node.sourceNodeId, node);
            }
        });
        return linked;
    }

    /**
     * Source ids inside a subtree whose top node a copy tombstoned, the tombstoned nodes included.
     * `tombstones` are the copy's `excludedFromSync` nodes.
     */
    static tombstonedSourceIds(
        sourceTree: NavigationMenuNode[],
        tombstones: NavigationMenuNode[]
    ): Set<string> {
        const tombstonedList = tombstones.map(node => node.sourceNodeId);
        const tombstoned = new Set(tombstonedList);
        const result = new Set<string>();
        MenuTree.collectTombstoned(sourceTree, false, tombstoned, result);
        return result;
    }

    private static walkLevel(
        nodes: NavigationMenuNode[],
        depth: number,
        parent: NavigationMenuNode | null,
        visit: NodeVisitor
    ): void {
        for (const node of nodes) {
            visit(node, depth, parent);
            MenuTree.walkLevel(node.children, depth + 1, node, visit);
        }
    }

    private static collectTombstoned(
        nodes: NavigationMenuNode[],
        insideTombstone: boolean,
        tombstoned: Set<string | undefined>,
        result: Set<string>
    ): void {
        for (const node of nodes) {
            const excluded = insideTombstone || tombstoned.has(node.id);
            if (excluded) {
                result.add(node.id);
            }
            MenuTree.collectTombstoned(node.children, excluded, tombstoned, result);
        }
    }
}
