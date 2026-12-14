import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { cloneMenuNode } from "./cloneMenuTree.js";
import { linkedCopyNodes } from "./linkedCopyNodes.js";
import { movedNodeIds } from "./movedNodeIds.js";
import { stripSyncFields } from "./stripSyncFields.js";
import { syncLinkedCopyNode } from "./syncLinkedCopyNode.js";
import { tombstonedSourceIds } from "./tombstonedSourceIds.js";
import type { SyncLinkedCopyNodeInput } from "./syncLinkedCopyNode.js";
import { deepEqual } from "./tree.js";
import { walkNodes } from "./tree.js";

export interface SyncCopyTreeInput {
    /** Through `toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    previousSourceTree?: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    /** Source node id → data in the copy's language. */
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    createNodeId(): string;
}

export interface CopyTreeChange {
    tree: NavigationMenuNode[];
    changed: boolean;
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

interface SyncState {
    input: SyncCopyTreeInput;
    copy: CopyIndex;
    source: SourceIndex;
    nodeInput: SyncLinkedCopyNodeInput;
    usedIds: Set<string>;
    /** Copy node id → its node in the result. */
    placed: Map<string, NavigationMenuNode>;
    /** Copy node ids placed at their source position. */
    sourcePlaced: Set<string>;
    /** Per children list: anchor id (ROOT = first) → the node last inserted after it. */
    lastInserted: Map<NavigationMenuNode[], Map<string, NavigationMenuNode>>;
}

const indexCopy = (copyTree: NavigationMenuNode[]): CopyIndex => {
    const index: CopyIndex = {
        ids: new Set(),
        parents: new Map(),
        siblings: new Map(),
        linkedBySource: linkedCopyNodes(copyTree),
        tombstones: []
    };
    walkNodes(copyTree, (node, _depth, parent) => {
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
};

const indexSource = (input: SyncCopyTreeInput, tombstones: NavigationMenuNode[]): SourceIndex => {
    const index: SourceIndex = {
        nodes: new Map(),
        excluded: tombstonedSourceIds(input.sourceTree, tombstones),
        previousTitles: new Map()
    };
    walkNodes(input.sourceTree, node => {
        index.nodes.set(node.id, node);
    });
    walkNodes(input.previousSourceTree ?? [], node => {
        index.previousTitles.set(node.id, node.title);
    });
    return index;
};

const canTakeChildren = (node: NavigationMenuNode, getType: NodeTypeLookup): boolean => {
    const type = getType(node.type);
    return !type || (type.allowsChildren(node) && !type.expands);
};

/** A new source node, cloned; it takes the source id unless a copy node uses it. */
const createSyncedNode = (sourceNode: NavigationMenuNode, state: SyncState): NavigationMenuNode => {
    const { sourceTree, mapped, getType, translatableFieldIds } = state.input;
    const clone = cloneMenuNode(sourceNode, { sourceTree, mapped, getType, translatableFieldIds });
    const id = state.usedIds.has(sourceNode.id) ? state.input.createNodeId() : sourceNode.id;
    state.usedIds.add(id);
    return { ...clone, id, changedBySync: true };
};

/** Every source node outside a tombstoned subtree, in source order: linked copy nodes synced, new ones cloned. */
const buildFromSource = (
    sourceNodes: NavigationMenuNode[],
    state: SyncState
): NavigationMenuNode[] => {
    const result: NavigationMenuNode[] = [];
    for (const sourceNode of sourceNodes) {
        if (state.source.excluded.has(sourceNode.id)) {
            continue;
        }
        const copyNode = state.copy.linkedBySource.get(sourceNode.id);
        let node: NavigationMenuNode;
        if (copyNode) {
            node = syncLinkedCopyNode(copyNode, sourceNode, state.nodeInput);
            state.placed.set(copyNode.id, node);
            state.sourcePlaced.add(copyNode.id);
        } else {
            node = createSyncedNode(sourceNode, state);
        }
        node.children = buildFromSource(sourceNode.children, state);
        result.push(node);
    }
    return result;
};

const previousSiblings = (id: string, state: SyncState): string[] => {
    const parentId = state.copy.parents.get(id) ?? ROOT;
    const siblings = state.copy.siblings.get(parentId) ?? [];
    return siblings.slice(0, siblings.indexOf(id)).reverse();
};

/** Inserts after the first anchor found in `children` (first when none), after nodes inserted there before. */
const insertNode = (
    children: NavigationMenuNode[],
    anchorIds: string[],
    node: NavigationMenuNode,
    state: SyncState
): void => {
    const anchor = anchorIds
        .map(id => state.placed.get(id))
        .find(candidate => candidate !== undefined && children.includes(candidate));
    const pointers = state.lastInserted.get(children) ?? new Map<string, NavigationMenuNode>();
    state.lastInserted.set(children, pointers);

    const key = anchor ? anchor.id : ROOT;
    let after = pointers.get(key) ?? anchor;
    while (after && pointers.has(after.id)) {
        after = pointers.get(after.id);
    }
    const index = after ? children.indexOf(after) + 1 : 0;
    children.splice(index, 0, node);
    pointers.set(key, node);
};

/** Children list of a placed copy node that can take children; the root list for ROOT. */
const containerOf = (
    id: string,
    root: NavigationMenuNode[],
    state: SyncState
): NavigationMenuNode[] | undefined => {
    if (id === ROOT) {
        return root;
    }
    const parent = state.placed.get(id);
    return parent && canTakeChildren(parent, state.input.getType) ? parent.children : undefined;
};

/**
 * After the sibling it followed when its parent survives and can take children; else under the
 * nearest such ancestor, right after the branch it came from, with `movedBySync`.
 */
const placeNode = (
    copyNode: NavigationMenuNode,
    node: NavigationMenuNode,
    root: NavigationMenuNode[],
    state: SyncState
): void => {
    const parentId = state.copy.parents.get(copyNode.id) ?? ROOT;
    const container = containerOf(parentId, root, state);
    if (container) {
        const anchorIds = previousSiblings(copyNode.id, state);
        insertNode(container, anchorIds, node, state);
    } else {
        let branch = parentId;
        let ancestor = state.copy.parents.get(branch) ?? ROOT;
        let target = containerOf(ancestor, root, state);
        while (!target) {
            branch = ancestor;
            ancestor = state.copy.parents.get(branch) ?? ROOT;
            target = containerOf(ancestor, root, state);
        }
        node.movedBySync = true;
        node.changedBySync = true;
        const branchSiblings = previousSiblings(branch, state);
        insertNode(target, [branch, ...branchSiblings], node, state);
    }
    state.placed.set(copyNode.id, node);
};

/**
 * Copy-only nodes as they are; a second node linked to the same source node becomes copy-only;
 * linked nodes whose source is tombstoned synced; nodes whose source is gone removed.
 */
const keptCopyNode = (
    copyNode: NavigationMenuNode,
    state: SyncState
): NavigationMenuNode | undefined => {
    if (copyNode.sourceNodeId === undefined) {
        return { ...copyNode, children: [] };
    }
    const sourceNode = state.source.nodes.get(copyNode.sourceNodeId);
    if (!sourceNode) {
        return undefined;
    }
    if (state.copy.linkedBySource.get(sourceNode.id) !== copyNode) {
        return { ...stripSyncFields(copyNode), children: [], changedBySync: true };
    }
    if (state.source.excluded.has(sourceNode.id)) {
        return syncLinkedCopyNode(copyNode, sourceNode, state.nodeInput);
    }
    return undefined;
};

/** Walks the copy in order, so a node is placed after its parent and the siblings before it. */
const placeCopyNodes = (
    nodes: NavigationMenuNode[],
    root: NavigationMenuNode[],
    state: SyncState
): void => {
    for (const copyNode of nodes) {
        if (copyNode.excludedFromSync) {
            continue;
        }
        if (!state.placed.has(copyNode.id)) {
            const node = keptCopyNode(copyNode, state);
            if (node) {
                placeNode(copyNode, node, root, state);
            }
        }
        placeCopyNodes(copyNode.children, root, state);
    }
};

/** Source-positioned nodes that moved relative to the copy get `changedBySync`. */
const flagMovedNodes = (tree: NavigationMenuNode[], state: SyncState): void => {
    const moved = movedNodeIds(tree, state.input.copyTree);
    walkNodes(tree, node => {
        if (state.sourcePlaced.has(node.id) && moved.has(node.id)) {
            node.changedBySync = true;
        }
    });
};

/**
 * Syncs a language copy's tree from its source. Pure: the caller maps the source
 * data to the copy's language first.
 */
export const syncCopyTree = (input: SyncCopyTreeInput): CopyTreeChange => {
    const copy = indexCopy(input.copyTree);
    const source = indexSource(input, copy.tombstones);
    const state: SyncState = {
        input,
        copy,
        source,
        nodeInput: { ...input, previousTitles: source.previousTitles },
        usedIds: new Set(copy.ids),
        placed: new Map(),
        sourcePlaced: new Set(),
        lastInserted: new Map()
    };

    const tree = buildFromSource(input.sourceTree, state);
    placeCopyNodes(input.copyTree, tree, state);
    flagMovedNodes(tree, state);

    const tombstones = copy.tombstones.filter(
        node => node.sourceNodeId !== undefined && state.source.nodes.has(node.sourceNodeId)
    );
    const result = [...tree, ...tombstones];
    return { tree: result, changed: !deepEqual(result, input.copyTree) };
};
