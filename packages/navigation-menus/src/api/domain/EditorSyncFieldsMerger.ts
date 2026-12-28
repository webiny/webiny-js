import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuNodeSyncFields } from "./MenuNodeSyncFields.js";
import { MenuTree } from "./MenuTree.js";
import { MenuValue } from "./MenuValue.js";
import { MovedNodeIds } from "~/shared/MovedNodeIds.js";

export interface EditorSyncFieldsMergerInput {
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

export class EditorSyncFieldsMerger {
    // The server owns the sync fields: the client can only clear flags.
    static merge(input: EditorSyncFieldsMergerInput): NavigationMenuNode[] {
        const previous = EditorSyncFieldsMerger.indexPrevious(input.previousTree);
        const tree = EditorSyncFieldsMerger.withoutTombstones(input.tree, previous);

        if (!input.isCopy) {
            return EditorSyncFieldsMerger.stripTree(tree);
        }

        const moved = MovedNodeIds.between(tree, input.previousTree);
        const presentIds = new Set<string>();

        const mergeTree = (nodes: NavigationMenuNode[]): NavigationMenuNode[] =>
            nodes.map(node => {
                presentIds.add(node.id);
                const previousNode = previous.nodes.get(node.id);
                let merged: NavigationMenuNode;
                if (previousNode) {
                    const wasMoved = moved.has(node.id);
                    merged = EditorSyncFieldsMerger.mergeNode(
                        node,
                        previousNode,
                        wasMoved,
                        input.translatableFieldIds
                    );
                } else {
                    merged = MenuNodeSyncFields.strip(node);
                }
                return { ...merged, children: mergeTree(node.children) };
            });

        const merged = mergeTree(tree);
        const removed = EditorSyncFieldsMerger.removedTombstones(input.previousTree, presentIds);
        return [...merged, ...previous.tombstones, ...removed];
    }

    private static indexPrevious(previousTree: NavigationMenuNode[]): PreviousIndex {
        const index: PreviousIndex = { nodes: new Map(), parents: new Map(), tombstones: [] };
        MenuTree.walk(previousTree, (node, _depth, parent) => {
            index.nodes.set(node.id, node);
            index.parents.set(node.id, parent ? parent.id : null);
            if (node.excludedFromSync) {
                index.tombstones.push(node);
            }
        });
        return index;
    }

    // Tombstones are owned by the server: they are added back from the previous tree.
    private static withoutTombstones(
        tree: NavigationMenuNode[],
        previous: PreviousIndex
    ): NavigationMenuNode[] {
        return tree
            .filter(node => !previous.nodes.get(node.id)?.excludedFromSync)
            .map(node => ({
                ...node,
                children: EditorSyncFieldsMerger.withoutTombstones(node.children, previous)
            }));
    }

    private static stripTree(tree: NavigationMenuNode[]): NavigationMenuNode[] {
        return tree.map(node => ({
            ...MenuNodeSyncFields.strip(node),
            children: EditorSyncFieldsMerger.stripTree(node.children)
        }));
    }

    private static contentWithoutSync(node: NavigationMenuNode): NavigationMenuNode {
        return {
            ...MenuNodeSyncFields.strip(node),
            targetTitle: undefined,
            children: []
        };
    }

    private static mergeNode(
        node: NavigationMenuNode,
        previousNode: NavigationMenuNode,
        moved: boolean,
        translatableFieldIds: string[]
    ): NavigationMenuNode {
        const textEdited =
            (node.title ?? "") !== (previousNode.title ?? "") ||
            !MenuValue.equals(node.overrides ?? {}, previousNode.overrides ?? {}) ||
            translatableFieldIds.some(
                fieldId =>
                    !MenuValue.equals(node.extensions[fieldId], previousNode.extensions[fieldId])
            );
        const typeOrDataEdited =
            node.type !== previousNode.type || !MenuValue.equals(node.data, previousNode.data);
        const content = EditorSyncFieldsMerger.contentWithoutSync(node);
        const previousContent = EditorSyncFieldsMerger.contentWithoutSync(previousNode);
        const edited = !MenuValue.equals(content, previousContent);

        const merged: NavigationMenuNode = MenuNodeSyncFields.strip(node);
        if (previousNode.sourceNodeId !== undefined) {
            merged.sourceNodeId = previousNode.sourceNodeId;
        }
        if (previousNode.sourceTextHash !== undefined) {
            merged.sourceTextHash = previousNode.sourceTextHash;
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
    }

    private static toTombstone(node: NavigationMenuNode): NavigationMenuNode {
        const {
            needsTranslation: _needsTranslation,
            missingTranslation: _missingTranslation,
            changedBySync: _changedBySync,
            movedBySync: _movedBySync,
            sourceTitleBefore: _sourceTitleBefore,
            ...kept
        } = node;
        return { ...kept, excludedFromSync: true, children: [] };
    }

    private static removedTombstones(
        previousTree: NavigationMenuNode[],
        presentIds: Set<string>
    ): NavigationMenuNode[] {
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
                    const tombstone = EditorSyncFieldsMerger.toTombstone(node);
                    result.push(tombstone);
                }
                walk(node.children, insideRemovedLinked || linked);
            }
        };
        walk(previousTree, false);
        return result;
    }
}
