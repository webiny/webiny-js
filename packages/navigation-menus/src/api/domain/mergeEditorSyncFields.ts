import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { deepEqual, walkNodes } from "./tree.js";
import { stripSyncFields } from "./stripSyncFields.js";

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

const ROOT = "";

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

const longestCommonSubsequence = (a: string[], b: string[]): Set<string> => {
    const lengths: number[][] = Array.from({ length: a.length + 1 }, () =>
        new Array<number>(b.length + 1).fill(0)
    );
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lengths[i][j] =
                a[i] === b[j]
                    ? lengths[i + 1][j + 1] + 1
                    : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
        }
    }
    const result = new Set<string>();
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            result.add(a[i]);
            i++;
            j++;
        } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
            // Ties pick one LCS, so in a swap of two siblings only one of them counts as moved.
            i++;
        } else {
            j++;
        }
    }
    return result;
};

/**
 * Ids of nodes the editor moved: the parent changed, or the node is outside the longest common
 * subsequence of the ids found under the same parent in both trees (new nodes and tombstones ignored).
 */
const movedNodeIds = (
    tree: NavigationMenuNode[],
    previousTree: NavigationMenuNode[],
    previous: PreviousIndex
): Set<string> => {
    const moved = new Set<string>();
    const parents = new Map<string, string | null>();
    walkNodes(tree, (node, _depth, parent) => {
        parents.set(node.id, parent ? parent.id : null);
    });

    const collectSiblings = (nodes: NavigationMenuNode[], target: Map<string, string[]>) => {
        walkNodes(nodes, (node, _depth, parent) => {
            const key = parent ? parent.id : ROOT;
            const list = target.get(key) ?? [];
            list.push(node.id);
            target.set(key, list);
        });
    };
    const before = new Map<string, string[]>();
    const after = new Map<string, string[]>();
    collectSiblings(previousTree, before);
    collectSiblings(tree, after);

    const sameParent = (id: string): boolean =>
        previous.nodes.has(id) &&
        !previous.nodes.get(id)?.excludedFromSync &&
        parents.has(id) &&
        previous.parents.get(id) === parents.get(id);

    for (const [id, parentId] of parents) {
        if (previous.nodes.has(id) && previous.parents.get(id) !== parentId) {
            moved.add(id);
        }
    }
    for (const [key, ids] of after) {
        const current = ids.filter(sameParent);
        const earlier = (before.get(key) ?? []).filter(sameParent);
        const kept = longestCommonSubsequence(earlier, current);
        for (const id of current) {
            if (!kept.has(id)) {
                moved.add(id);
            }
        }
    }
    return moved;
};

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
                result.push(toTombstone(node));
            }
            walk(node.children, insideRemovedLinked || linked);
        }
    };
    walk(previousTree, false);
    return result;
};

/**
 * Decision 1: the server owns the sync fields of an editor save. Sync fields come from the
 * previous latest tree; the client can only clear flags; tombstones are kept at the end of the
 * root level. Roots and detached menus (`isCopy: false`) lose every sync field and tombstone.
 */
export const mergeEditorSyncFields = (input: MergeEditorSyncFieldsInput): NavigationMenuNode[] => {
    const previous = indexPrevious(input.previousTree);
    const tree = withoutTombstones(input.tree, previous);

    if (!input.isCopy) {
        return stripTree(tree);
    }

    const moved = movedNodeIds(tree, input.previousTree, previous);
    const presentIds = new Set<string>();

    const mergeTree = (nodes: NavigationMenuNode[]): NavigationMenuNode[] =>
        nodes.map(node => {
            presentIds.add(node.id);
            const previousNode = previous.nodes.get(node.id);
            const merged = previousNode
                ? mergeNode(node, previousNode, moved.has(node.id), input.translatableFieldIds)
                : stripSyncFields(node);
            return { ...merged, children: mergeTree(node.children) };
        });

    const merged = mergeTree(tree);
    return [
        ...merged,
        ...previous.tombstones,
        ...removedTombstones(input.previousTree, presentIds)
    ];
};
