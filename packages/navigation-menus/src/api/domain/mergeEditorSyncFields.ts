import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { deepEqual } from "./tree.js";
import { walkNodes } from "./tree.js";
import { stripSyncFields } from "./stripSyncFields.js";
import { movedNodeIds } from "./movedNodeIds.js";

export interface MergeEditorSyncFieldsInput {
    tree: NavigationMenuNode[];
    previousTree: NavigationMenuNode[];
    isCopy: boolean;
    translatableFieldIds: string[];
}

interface PreviousIndex {
    nodes: Map<string, NavigationMenuNode>;
    parents: Map<string, string | null>;
    tombstones: NavigationMenuNode[];
}

const indexPrevious = (previousTree: NavigationMenuNode[]): PreviousIndex => {
    const index: PreviousIndex = { nodes: new Map(), parents: new Map(), tombstones: [] };
    walkNodes(previousTree, (node, _depth, parent) => {
        index.nodes.set(node.id, node);
        index.parents.set(node.id, parent ? parent.id : null);
        if (node.excludedFromSync) {
            index.tombstones.push(node);
        }
    });
    return index;
};

/**
 * Drops every node whose previous version is a tombstone, with whatever the client put under it.
 * Tombstones are owned by the server: they are added back from the previous tree.
 */
const withoutTombstones = (
    tree: NavigationMenuNode[],
    previous: PreviousIndex
): NavigationMenuNode[] =>
    tree
        .filter(node => !previous.nodes.get(node.id)?.excludedFromSync)
        .map(node => ({ ...node, children: withoutTombstones(node.children, previous) }));

const stripTree = (tree: NavigationMenuNode[]): NavigationMenuNode[] =>
    tree.map(node => ({ ...stripSyncFields(node), children: stripTree(node.children) }));

const contentWithoutSync = (node: NavigationMenuNode): NavigationMenuNode => ({
    ...stripSyncFields(node),
    children: []
});

const mergeNode = (
    node: NavigationMenuNode,
    previousNode: NavigationMenuNode,
    moved: boolean,
    translatableFieldIds: string[]
): NavigationMenuNode => {
    const textEdited =
        (node.title ?? "") !== (previousNode.title ?? "") ||
        !deepEqual(node.overrides ?? {}, previousNode.overrides ?? {}) ||
        translatableFieldIds.some(
            fieldId => !deepEqual(node.extensions[fieldId], previousNode.extensions[fieldId])
        );
    const typeOrDataEdited =
        node.type !== previousNode.type || !deepEqual(node.data, previousNode.data);
    const edited = !deepEqual(contentWithoutSync(node), contentWithoutSync(previousNode));

    const merged: NavigationMenuNode = stripSyncFields(node);
    if (previousNode.sourceNodeId !== undefined) {
        merged.sourceNodeId = previousNode.sourceNodeId;
    }
    if (previousNode.sourceTextHash !== undefined) {
        merged.sourceTextHash = previousNode.sourceTextHash;
    }
    if (previousNode.excludedFromSync !== undefined) {
        merged.excludedFromSync = previousNode.excludedFromSync;
    }
    if (previousNode.needsTranslation && node.needsTranslation !== false && !textEdited) {
        merged.needsTranslation = true;
        if (previousNode.sourceTitleBefore !== undefined) {
            merged.sourceTitleBefore = previousNode.sourceTitleBefore;
        }
    }
    if (previousNode.missingTranslation && !typeOrDataEdited) {
        merged.missingTranslation = true;
    }
    const keepsSyncChange = !edited && !moved;
    if (previousNode.changedBySync && node.changedBySync !== false && keepsSyncChange) {
        merged.changedBySync = true;
    }
    if (previousNode.movedBySync && node.movedBySync !== false && keepsSyncChange) {
        merged.movedBySync = true;
    }
    return merged;
};

const toTombstone = (node: NavigationMenuNode): NavigationMenuNode => {
    const {
        needsTranslation: _needsTranslation,
        missingTranslation: _missingTranslation,
        changedBySync: _changedBySync,
        movedBySync: _movedBySync,
        sourceTitleBefore: _sourceTitleBefore,
        ...kept
    } = node;
    return { ...kept, excludedFromSync: true, children: [] };
};

/**
 * Tombstones for source-linked nodes the editor removed: only the topmost removed source-linked
 * node of a removed subtree gets one. Returned in previous-tree order.
 */
const removedTombstones = (
    previousTree: NavigationMenuNode[],
    presentIds: Set<string>
): NavigationMenuNode[] => {
    const result: NavigationMenuNode[] = [];
    const walk = (nodes: NavigationMenuNode[], insideRemovedLinked: boolean) => {
        for (const node of nodes) {
            if (node.excludedFromSync) {
                continue;
            }
            if (presentIds.has(node.id)) {
                walk(node.children, false);
                continue;
            }
            const linked = node.sourceNodeId !== undefined;
            if (linked && !insideRemovedLinked) {
                const tombstone = toTombstone(node);
                result.push(tombstone);
            }
            walk(node.children, insideRemovedLinked || linked);
        }
    };
    walk(previousTree, false);
    return result;
};

/**
 * The server owns the sync fields of an editor save. Sync fields come from the
 * previous latest tree; the client can only clear flags; tombstones are kept at the end of the
 * root level. Roots and detached menus (`isCopy: false`) lose every sync field and tombstone.
 */
export const mergeEditorSyncFields = (input: MergeEditorSyncFieldsInput): NavigationMenuNode[] => {
    const previous = indexPrevious(input.previousTree);
    const tree = withoutTombstones(input.tree, previous);

    if (!input.isCopy) {
        return stripTree(tree);
    }

    const moved = movedNodeIds(tree, input.previousTree);
    const presentIds = new Set<string>();

    const mergeTree = (nodes: NavigationMenuNode[]): NavigationMenuNode[] =>
        nodes.map(node => {
            presentIds.add(node.id);
            const previousNode = previous.nodes.get(node.id);
            let merged: NavigationMenuNode;
            if (previousNode) {
                const wasMoved = moved.has(node.id);
                merged = mergeNode(node, previousNode, wasMoved, input.translatableFieldIds);
            } else {
                merged = stripSyncFields(node);
            }
            return { ...merged, children: mergeTree(node.children) };
        });

    const merged = mergeTree(tree);
    return [
        ...merged,
        ...previous.tombstones,
        ...removedTombstones(input.previousTree, presentIds)
    ];
};
