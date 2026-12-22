import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { MenuTree } from "./MenuTree.js";
import { MenuValue } from "./MenuValue.js";
import { MovedNodeIds } from "~/shared/MovedNodeIds.js";
import { NodeTextHash } from "./NodeTextHash.js";

export type MenuSourceChangeKind = "added" | "moved" | "renamed" | "relinked" | "removed";

export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    /** The linked copy node; none for `added`. */
    nodeId?: string;
    /** The source title; the copy node's title for `removed`. */
    title?: string;
}

export interface MenuSourceChangesInput {
    /** Through `MenuTree.toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    /** Source node id → the node in the copy's language. */
    mapped: MappedNodeData;
    translatableFieldIds: string[];
}

/** Keeps copy-only node ids apart from source ids in the projected copy tree. */
const COPY_ONLY_PREFIX = "copy-only:";

/** What changed in a language copy's source since the copy's last sync. */
export class MenuSourceChanges {
    /**
     * What changed in the source since the copy's last sync, matched by `sourceNodeId`. Source tree
     * order (depth-first) for added, moved, renamed and relinked, then removed in copy tree order.
     * Linked copy nodes whose source lies inside a tombstoned subtree are neither moved nor removed.
     */
    static diff(input: MenuSourceChangesInput): MenuSourceChange[] {
        const { sourceTree, copyTree, mapped, translatableFieldIds } = input;
        const tombstones: NavigationMenuNode[] = [];
        MenuTree.walk(copyTree, node => {
            // A restore-pending tombstone excludes nothing: the next sync adds its source node back.
            if (node.excludedFromSync && !node.restorePending) {
                tombstones.push(node);
            }
        });
        const excluded = MenuTree.tombstonedSourceIds(sourceTree, tombstones);
        const linked = MenuTree.linkedCopyNodes(copyTree);
        const includedSource = MenuSourceChanges.withoutExcluded(sourceTree, excluded);
        const projectedCopy = MenuSourceChanges.projectCopyTree(copyTree, linked);
        const moved = MovedNodeIds.between(includedSource, projectedCopy);

        const changes: MenuSourceChange[] = [];
        const sourceIds = new Set<string>();
        MenuTree.walk(sourceTree, sourceNode => {
            sourceIds.add(sourceNode.id);
            const copyNode = linked.get(sourceNode.id);
            const sourceTitle = sourceNode.title?.trim() || sourceNode.targetTitle;
            const base = { sourceNodeId: sourceNode.id, title: sourceTitle };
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
            if (
                NodeTextHash.from(sourceNode, translatableFieldIds).toString() !==
                copyNode.sourceTextHash
            ) {
                changes.push({ kind: "renamed", ...linkedBase });
            }
            const data = MenuSourceChanges.mappedDataOf(sourceNode, mapped);
            if (
                data !== undefined &&
                !copyNode.missingTranslation &&
                !MenuValue.equals(data, copyNode.data)
            ) {
                changes.push({ kind: "relinked", ...linkedBase });
            }
        });

        MenuTree.walk(copyTree, copyNode => {
            if (
                !copyNode.excludedFromSync &&
                copyNode.sourceNodeId !== undefined &&
                !sourceIds.has(copyNode.sourceNodeId)
            ) {
                const title = copyNode.title?.trim() || copyNode.targetTitle;
                changes.push({
                    kind: "removed",
                    sourceNodeId: copyNode.sourceNodeId,
                    nodeId: copyNode.id,
                    title
                });
            }
        });
        return changes;
    }

    /** Source tree without the tombstoned subtrees. */
    private static withoutExcluded(
        nodes: NavigationMenuNode[],
        excluded: Set<string>
    ): NavigationMenuNode[] {
        return nodes
            .filter(node => !excluded.has(node.id))
            .map(node => ({
                ...node,
                children: MenuSourceChanges.withoutExcluded(node.children, excluded)
            }));
    }

    /** The copy tree with linked nodes under their source ids, tombstones dropped. */
    private static projectCopyTree(
        nodes: NavigationMenuNode[],
        linked: Map<string, NavigationMenuNode>
    ): NavigationMenuNode[] {
        return nodes
            .filter(node => !node.excludedFromSync)
            .map(node => {
                const sourceNodeId = node.sourceNodeId;
                const isLinked = sourceNodeId !== undefined && linked.get(sourceNodeId) === node;
                const id = isLinked ? sourceNodeId : `${COPY_ONLY_PREFIX}${node.id}`;
                const children = MenuSourceChanges.projectCopyTree(node.children, linked);
                return { ...node, id, children };
            });
    }

    /** An absent mapping keeps the source data; `null` keeps it too (flagged missing on sync). */
    private static mappedDataOf(
        sourceNode: NavigationMenuNode,
        mapped: MappedNodeData
    ): Record<string, unknown> | undefined {
        if (!mapped.has(sourceNode.id)) {
            return undefined;
        }
        return mapped.get(sourceNode.id)?.data ?? sourceNode.data;
    }
}
