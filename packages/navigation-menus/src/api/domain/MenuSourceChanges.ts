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
    nodeId?: string;
    title?: string;
    settings?: MenuNodeSetting[];
    fieldIds?: string[];
}

export interface MenuSourceChangesInput {
    // Through `MenuTree.toSourceTree`.
    sourceTree: NavigationMenuNode[];
    copyTree: NavigationMenuNode[];
    mapped: MappedNodeData;
    translatableFieldIds: string[];
    // Through `MenuTree.toSourceTree`.
    previousSourceTree?: NavigationMenuNode[];
    fieldIds: string[];
}

interface TranslatableTextChange {
    renamed: boolean;
    fieldIds: string[];
}

// Keeps copy-only node ids apart from source ids.
const COPY_ONLY_PREFIX = "copy-only:";

export class MenuSourceChanges {
    static diff(input: MenuSourceChangesInput): MenuSourceChange[] {
        const { sourceTree, copyTree, mapped, translatableFieldIds } = input;
        const tombstones: NavigationMenuNode[] = [];
        MenuTree.walk(copyTree, node => {
            /*
             * A restore-pending tombstone excludes nothing: the next sync adds its source node
             * back.
             */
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

    /*
     * The text hash covers title and translatable fields; the previous source node tells which
     * changed.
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
