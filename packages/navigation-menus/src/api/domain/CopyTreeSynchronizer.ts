import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { CopyTreeChange } from "./CopyTreeChange.js";
import { LinkedCopyNodeSynchronizer } from "./LinkedCopyNodeSynchronizer.js";
import type { LinkedCopyNodeSynchronizerInput } from "./LinkedCopyNodeSynchronizer.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { MenuNodeSyncFields } from "./MenuNodeSyncFields.js";
import { MenuTree } from "./MenuTree.js";
import { MenuTreeCloner } from "./MenuTreeCloner.js";
import { MenuValue } from "./MenuValue.js";
import { MovedNodeIds } from "~/shared/MovedNodeIds.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";

export interface CopyTreeSynchronizerInput {
    /** Through `MenuTree.toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    previousSourceTree?: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    /** Source node id → the node in the copy's language. */
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    createNodeId(): string;
}

/** Parent key of root-level nodes. */
const ROOT = "";

interface CopyIndex {
    ids: Set<string>;
    parents: Map<string, string>;
    siblings: Map<string, string[]>;
    linkedBySource: Map<string, NavigationMenuNode>;
    tombstones: NavigationMenuNode[];
}

interface SourceIndex {
    nodes: Map<string, NavigationMenuNode>;
    /** Source ids inside a tombstoned subtree, the tombstoned nodes included. */
    excluded: Set<string>;
    previousTitles: Map<string, string | undefined>;
}

/**
 * Syncs a language copy's tree from its source. Pure: the caller maps the source
 * data to the copy's language first.
 */
export class CopyTreeSynchronizer {
    private readonly input: CopyTreeSynchronizerInput;
    private readonly copy: CopyIndex;
    private readonly source: SourceIndex;
    private readonly nodeInput: LinkedCopyNodeSynchronizerInput;
    private readonly usedIds: Set<string>;
    /** Copy node id → its node in the result. */
    private readonly placed = new Map<string, NavigationMenuNode>();
    /** Copy node ids placed at their source position. */
    private readonly sourcePlaced = new Set<string>();
    /** Per children list: anchor id (ROOT = first) → the node last inserted after it. */
    private readonly lastInserted = new Map<
        NavigationMenuNode[],
        Map<string, NavigationMenuNode>
    >();

    private constructor(input: CopyTreeSynchronizerInput) {
        this.input = input;
        this.copy = CopyTreeSynchronizer.indexCopy(input.copyTree);
        this.source = CopyTreeSynchronizer.indexSource(input, this.copy.tombstones);
        this.nodeInput = { ...input, previousTitles: this.source.previousTitles };
        this.usedIds = new Set(this.copy.ids);
    }

    static sync(input: CopyTreeSynchronizerInput): CopyTreeChange {
        const synchronizer = new CopyTreeSynchronizer(input);
        return synchronizer.run();
    }

    private run(): CopyTreeChange {
        const tree = this.buildFromSource(this.input.sourceTree);
        this.placeCopyNodes(this.input.copyTree, tree);
        this.flagMovedNodes(tree);

        const tombstones = this.copy.tombstones.filter(
            node => node.sourceNodeId !== undefined && this.source.nodes.has(node.sourceNodeId)
        );
        const result = [...tree, ...tombstones];
        const after = MenuTree.withoutTargetTitles(result);
        const before = MenuTree.withoutTargetTitles(this.input.copyTree);
        return { tree: result, changed: !MenuValue.equals(after, before) };
    }

    /** A new source node, cloned; it takes the source id unless a copy node uses it. */
    private createSyncedNode(sourceNode: NavigationMenuNode): NavigationMenuNode {
        const { sourceTree, mapped, getType, translatableFieldIds } = this.input;
        const clone = MenuTreeCloner.cloneNode(sourceNode, {
            sourceTree,
            mapped,
            getType,
            translatableFieldIds
        });
        const id = this.usedIds.has(sourceNode.id) ? this.input.createNodeId() : sourceNode.id;
        this.usedIds.add(id);
        return { ...clone, id, changedBySync: true };
    }

    /** Every source node outside a tombstoned subtree, in source order: linked copy nodes synced, new ones cloned. */
    private buildFromSource(sourceNodes: NavigationMenuNode[]): NavigationMenuNode[] {
        const result: NavigationMenuNode[] = [];
        for (const sourceNode of sourceNodes) {
            if (this.source.excluded.has(sourceNode.id)) {
                continue;
            }
            const copyNode = this.copy.linkedBySource.get(sourceNode.id);
            let node: NavigationMenuNode;
            if (copyNode) {
                node = LinkedCopyNodeSynchronizer.sync(copyNode, sourceNode, this.nodeInput);
                this.placed.set(copyNode.id, node);
                this.sourcePlaced.add(copyNode.id);
            } else {
                node = this.createSyncedNode(sourceNode);
            }
            node.children = this.buildFromSource(sourceNode.children);
            result.push(node);
        }
        return result;
    }

    private previousSiblings(id: string): string[] {
        const parentId = this.copy.parents.get(id) ?? ROOT;
        const siblings = this.copy.siblings.get(parentId) ?? [];
        return siblings.slice(0, siblings.indexOf(id)).reverse();
    }

    /** Inserts after the first anchor found in `children` (first when none), after nodes inserted there before. */
    private insertNode(
        children: NavigationMenuNode[],
        anchorIds: string[],
        node: NavigationMenuNode
    ): void {
        const anchor = anchorIds
            .map(id => this.placed.get(id))
            .find(candidate => candidate !== undefined && children.includes(candidate));
        const pointers = this.lastInserted.get(children) ?? new Map<string, NavigationMenuNode>();
        this.lastInserted.set(children, pointers);

        const key = anchor ? anchor.id : ROOT;
        let after = pointers.get(key) ?? anchor;
        while (after && pointers.has(after.id)) {
            after = pointers.get(after.id);
        }
        const index = after ? children.indexOf(after) + 1 : 0;
        children.splice(index, 0, node);
        pointers.set(key, node);
    }

    /** Children list of a placed copy node that can take children; the root list for ROOT. */
    private containerOf(id: string, root: NavigationMenuNode[]): NavigationMenuNode[] | undefined {
        if (id === ROOT) {
            return root;
        }
        const parent = this.placed.get(id);
        if (parent && CopyTreeSynchronizer.canTakeChildren(parent, this.input.getType)) {
            return parent.children;
        }
        return undefined;
    }

    /**
     * After the sibling it followed when its parent survives and can take children; else under the
     * nearest such ancestor, right after the branch it came from, with `movedBySync`.
     */
    private placeNode(
        copyNode: NavigationMenuNode,
        node: NavigationMenuNode,
        root: NavigationMenuNode[]
    ): void {
        const parentId = this.copy.parents.get(copyNode.id) ?? ROOT;
        const container = this.containerOf(parentId, root);
        if (container) {
            const anchorIds = this.previousSiblings(copyNode.id);
            this.insertNode(container, anchorIds, node);
        } else {
            let branch = parentId;
            let ancestor = this.copy.parents.get(branch) ?? ROOT;
            let target = this.containerOf(ancestor, root);
            while (!target) {
                branch = ancestor;
                ancestor = this.copy.parents.get(branch) ?? ROOT;
                target = this.containerOf(ancestor, root);
            }
            node.movedBySync = true;
            node.changedBySync = true;
            const branchSiblings = this.previousSiblings(branch);
            this.insertNode(target, [branch, ...branchSiblings], node);
        }
        this.placed.set(copyNode.id, node);
    }

    /**
     * Copy-only nodes as they are; a second node linked to the same source node becomes copy-only;
     * linked nodes whose source is tombstoned synced; nodes whose source is gone removed.
     */
    private keptCopyNode(copyNode: NavigationMenuNode): NavigationMenuNode | undefined {
        if (copyNode.sourceNodeId === undefined) {
            return { ...copyNode, children: [] };
        }
        const sourceNode = this.source.nodes.get(copyNode.sourceNodeId);
        if (!sourceNode) {
            return undefined;
        }
        if (this.copy.linkedBySource.get(sourceNode.id) !== copyNode) {
            const stripped = MenuNodeSyncFields.strip(copyNode);
            return { ...stripped, children: [], changedBySync: true };
        }
        if (this.source.excluded.has(sourceNode.id)) {
            return LinkedCopyNodeSynchronizer.sync(copyNode, sourceNode, this.nodeInput);
        }
        return undefined;
    }

    /** Walks the copy in order, so a node is placed after its parent and the siblings before it. */
    private placeCopyNodes(nodes: NavigationMenuNode[], root: NavigationMenuNode[]): void {
        for (const copyNode of nodes) {
            if (copyNode.excludedFromSync) {
                continue;
            }
            if (!this.placed.has(copyNode.id)) {
                const node = this.keptCopyNode(copyNode);
                if (node) {
                    this.placeNode(copyNode, node, root);
                }
            }
            this.placeCopyNodes(copyNode.children, root);
        }
    }

    /** Source-positioned nodes that moved relative to the copy get `changedBySync`. */
    private flagMovedNodes(tree: NavigationMenuNode[]): void {
        const moved = MovedNodeIds.between(tree, this.input.copyTree);
        MenuTree.walk(tree, node => {
            if (this.sourcePlaced.has(node.id) && moved.has(node.id)) {
                node.changedBySync = true;
            }
        });
    }

    private static indexCopy(copyTree: NavigationMenuNode[]): CopyIndex {
        const index: CopyIndex = {
            ids: new Set(),
            parents: new Map(),
            siblings: new Map(),
            linkedBySource: MenuTree.linkedCopyNodes(copyTree),
            tombstones: []
        };
        MenuTree.walk(copyTree, (node, _depth, parent) => {
            // A restored tombstone is left out: its source node comes back under the source id.
            if (node.restorePending) {
                return;
            }
            index.ids.add(node.id);
            if (node.excludedFromSync) {
                index.tombstones.push(node);
                return;
            }
            const key = parent ? parent.id : ROOT;
            index.parents.set(node.id, key);
            const siblings = index.siblings.get(key);
            if (siblings) {
                siblings.push(node.id);
            } else {
                index.siblings.set(key, [node.id]);
            }
        });
        return index;
    }

    private static indexSource(
        input: CopyTreeSynchronizerInput,
        tombstones: NavigationMenuNode[]
    ): SourceIndex {
        const index: SourceIndex = {
            nodes: new Map(),
            excluded: MenuTree.tombstonedSourceIds(input.sourceTree, tombstones),
            previousTitles: new Map()
        };
        MenuTree.walk(input.sourceTree, node => {
            index.nodes.set(node.id, node);
        });
        MenuTree.walk(input.previousSourceTree ?? [], node => {
            index.previousTitles.set(node.id, node.title);
        });
        return index;
    }

    private static canTakeChildren(node: NavigationMenuNode, getType: NodeTypeLookup): boolean {
        const type = getType(node.type);
        return !type || (type.allowsChildren(node) && !type.expands);
    }
}
