import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { MenuTree } from "./MenuTree.js";
import { MenuValue } from "./MenuValue.js";
import { MovedNodeIds } from "~/shared/MovedNodeIds.js";
import { NodeTextHash } from "./NodeTextHash.js";

export type MenuSourceChangeKind =
    | "added"
    | "moved"
    | "renamed"
    | "relinked"
    | "settings"
    | "removed";

export type MenuNodeSetting = "type" | "expandPlacement" | "openIn" | "hidden";

export interface MenuSourceChange {
    kind: MenuSourceChangeKind;
    sourceNodeId: string;
    /** The linked copy node; none for `added`. */
    nodeId?: string;
    /** The source title; the copy node's title for `removed`. */
    title?: string;
    /** For `settings` only, in form order. */
    settings?: MenuNodeSetting[];
    /** For `settings` only: the changed custom fields, in registry order, unknown ids last. */
    fieldIds?: string[];
}

export interface MenuSourceChangesInput {
    /** Through `MenuTree.toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    /** Source node id → the node in the copy's language. */
    mapped: MappedNodeData;
    translatableFieldIds: string[];
    /** The source at the copy's last sync, through `MenuTree.toSourceTree`. */
    previousSourceTree?: NavigationMenuNode[];
    /** Every registry field id. */
    fieldIds: string[];
}

interface TranslatableTextChange {
    renamed: boolean;
    fieldIds: string[];
}

/** Keeps copy-only node ids apart from source ids in the projected copy tree. */
const COPY_ONLY_PREFIX = "copy-only:";

/** What changed in a language copy's source since the copy's last sync. */
export class MenuSourceChanges {
    /**
     * What changed in the source since the copy's last sync, matched by `sourceNodeId`. Source tree
     * order (depth-first) for added, moved, renamed, relinked and settings, then removed in copy
     * tree order.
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
        const previousNodes = new Map<string, NavigationMenuNode>();
        MenuTree.walk(input.previousSourceTree ?? [], node => {
            previousNodes.set(node.id, node);
        });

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
            const previousNode = previousNodes.get(sourceNode.id);
            // An editor can change these values in the copy, so the copy node is only the fallback.
            const baseline = previousNode ?? copyNode;
            const text = MenuSourceChanges.translatableTextChange(
                sourceNode,
                copyNode,
                previousNode,
                translatableFieldIds
            );
            if (text.renamed) {
                changes.push({ kind: "renamed", ...linkedBase });
            }
            const data = MenuSourceChanges.mappedDataOf(sourceNode, mapped);
            let relinked = data !== undefined && !MenuValue.equals(data, copyNode.data);
            // A sync writes the source data to a node with a missing translation.
            if (copyNode.missingTranslation) {
                relinked = !MenuValue.equals(sourceNode.data, baseline.data);
            }
            if (relinked) {
                changes.push({ kind: "relinked", ...linkedBase });
            }
            const settings = MenuSourceChanges.changedSettings(sourceNode, baseline);
            const extensionIds = MenuSourceChanges.changedExtensionIds(
                sourceNode,
                baseline,
                translatableFieldIds
            );
            const changedIds = new Set([...text.fieldIds, ...extensionIds]);
            if (settings.length > 0 || changedIds.size > 0) {
                const known = input.fieldIds.filter(fieldId => changedIds.has(fieldId));
                const unknown = [...changedIds].filter(
                    fieldId => !input.fieldIds.includes(fieldId)
                );
                const fieldIds = [...known, ...unknown];
                changes.push({ kind: "settings", ...linkedBase, settings, fieldIds });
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

    /**
     * The text hash covers the title and the translatable fields together; the previous source node
     * tells which of them changed.
     */
    private static translatableTextChange(
        sourceNode: NavigationMenuNode,
        copyNode: NavigationMenuNode,
        previousNode: NavigationMenuNode | undefined,
        translatableFieldIds: string[]
    ): TranslatableTextChange {
        const textHash = NodeTextHash.from(sourceNode, translatableFieldIds).toString();
        if (textHash === copyNode.sourceTextHash) {
            return { renamed: false, fieldIds: [] };
        }
        if (!previousNode) {
            return { renamed: true, fieldIds: [] };
        }
        const fieldIds = translatableFieldIds.filter(
            fieldId =>
                !MenuValue.equals(sourceNode.extensions[fieldId], previousNode.extensions[fieldId])
        );
        const titleChanged = (sourceNode.title ?? "") !== (previousNode.title ?? "");
        return { renamed: titleChanged || fieldIds.length === 0, fieldIds };
    }

    /** An absent value equals its default. */
    private static changedSettings(
        sourceNode: NavigationMenuNode,
        baseline: NavigationMenuNode
    ): MenuNodeSetting[] {
        const settings: MenuNodeSetting[] = [];
        const placement = sourceNode.expandPlacement ?? "children";
        if (sourceNode.type !== baseline.type) {
            // A type change clears the placement, so it is not compared then.
            settings.push("type");
        } else if (placement !== (baseline.expandPlacement ?? "children")) {
            settings.push("expandPlacement");
        }
        if ((sourceNode.openIn ?? "self") !== (baseline.openIn ?? "self")) {
            settings.push("openIn");
        }
        if ((sourceNode.hidden ?? false) !== (baseline.hidden ?? false)) {
            settings.push("hidden");
        }
        return settings;
    }

    /** The non-translatable custom fields that differ. */
    private static changedExtensionIds(
        sourceNode: NavigationMenuNode,
        baseline: NavigationMenuNode,
        translatableFieldIds: string[]
    ): string[] {
        const keys = new Set([
            ...Object.keys(sourceNode.extensions),
            ...Object.keys(baseline.extensions)
        ]);
        return [...keys].filter(
            key =>
                !translatableFieldIds.includes(key) &&
                !MenuValue.equals(sourceNode.extensions[key], baseline.extensions[key])
        );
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
