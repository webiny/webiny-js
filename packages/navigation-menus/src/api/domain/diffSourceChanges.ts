import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { linkedCopyNodes } from "./linkedCopyNodes.js";
import { movedNodeIds } from "./movedNodeIds.js";
import { nodeTextHash } from "./nodeTextHash.js";
import { tombstonedSourceIds } from "./tombstonedSourceIds.js";
import { deepEqual } from "./tree.js";
import { walkNodes } from "./tree.js";

export type MenuSourceChangeKind = "added" | "moved" | "renamed" | "relinked" | "removed";

export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    /** The linked copy node; none for `added`. */
    nodeId?: string;
    /** The source title; the copy node's title for `removed`. */
    title?: string;
}

export interface DiffSourceChangesInput {
    /** Through `toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    /** Source node id → data in the copy's language. */
    mapped: MappedNodeData;
    translatableFieldIds: string[];
}

/** Keeps copy-only node ids apart from source ids in the projected copy tree. */
const COPY_ONLY_PREFIX = "copy-only:";

/** Source tree without the tombstoned subtrees. */
const withoutExcluded = (
    nodes: NavigationMenuNode[],
    excluded: Set<string>
): NavigationMenuNode[] =>
    nodes
        .filter(node => !excluded.has(node.id))
        .map(node => ({ ...node, children: withoutExcluded(node.children, excluded) }));

/** The copy tree with linked nodes under their source ids, tombstones dropped. */
const projectCopyTree = (
    nodes: NavigationMenuNode[],
    linked: Map<string, NavigationMenuNode>
): NavigationMenuNode[] =>
    nodes
        .filter(node => !node.excludedFromSync)
        .map(node => {
            const sourceNodeId = node.sourceNodeId;
            const isLinked = sourceNodeId !== undefined && linked.get(sourceNodeId) === node;
            const id = isLinked ? sourceNodeId : `${COPY_ONLY_PREFIX}${node.id}`;
            return { ...node, id, children: projectCopyTree(node.children, linked) };
        });

/** An absent mapping keeps the source data; `null` keeps it too (flagged missing on sync). */
const mappedDataOf = (
    sourceNode: NavigationMenuNode,
    mapped: MappedNodeData
): Record<string, unknown> | undefined => {
    if (!mapped.has(sourceNode.id)) {
        return undefined;
    }
    return mapped.get(sourceNode.id) ?? sourceNode.data;
};

/**
 * What changed in the source since the copy's last sync, matched by `sourceNodeId`. Source tree
 * order (depth-first) for added, moved, renamed and relinked, then removed in copy tree order.
 * Linked copy nodes whose source lies inside a tombstoned subtree are neither moved nor removed.
 */
export const diffSourceChanges = (input: DiffSourceChangesInput): MenuSourceChange[] => {
    const { sourceTree, copyTree, mapped, translatableFieldIds } = input;
    const tombstones: NavigationMenuNode[] = [];
    walkNodes(copyTree, node => {
        // A restore-pending tombstone excludes nothing: the next sync adds its source node back.
        if (node.excludedFromSync && !node.restorePending) {
            tombstones.push(node);
        }
    });
    const excluded = tombstonedSourceIds(sourceTree, tombstones);
    const linked = linkedCopyNodes(copyTree);
    const moved = movedNodeIds(
        withoutExcluded(sourceTree, excluded),
        projectCopyTree(copyTree, linked)
    );

    const changes: MenuSourceChange[] = [];
    const sourceIds = new Set<string>();
    walkNodes(sourceTree, sourceNode => {
        sourceIds.add(sourceNode.id);
        const copyNode = linked.get(sourceNode.id);
        const base = { sourceNodeId: sourceNode.id, title: sourceNode.title };
        if (!copyNode) {
            if (!excluded.has(sourceNode.id)) {
                changes.push({ kind: "added", ...base });
            }
            return;
        }
        const linkedBase = { ...base, nodeId: copyNode.id };
        if (moved.has(sourceNode.id)) {
            changes.push({ kind: "moved", ...linkedBase });
        }
        if (nodeTextHash(sourceNode, translatableFieldIds) !== copyNode.sourceTextHash) {
            changes.push({ kind: "renamed", ...linkedBase });
        }
        const data = mappedDataOf(sourceNode, mapped);
        if (data !== undefined && !copyNode.missingTranslation && !deepEqual(data, copyNode.data)) {
            changes.push({ kind: "relinked", ...linkedBase });
        }
    });

    walkNodes(copyTree, copyNode => {
        if (
            !copyNode.excludedFromSync &&
            copyNode.sourceNodeId !== undefined &&
            !sourceIds.has(copyNode.sourceNodeId)
        ) {
            changes.push({
                kind: "removed",
                sourceNodeId: copyNode.sourceNodeId,
                nodeId: copyNode.id,
                title: copyNode.title
            });
        }
    });
    return changes;
};
