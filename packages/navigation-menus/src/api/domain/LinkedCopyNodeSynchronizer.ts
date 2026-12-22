import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNode } from "./MappedNodeData.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { CopyTargetTitle } from "./CopyTargetTitle.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { MenuValue } from "./MenuValue.js";
import { NodeTextHash } from "./NodeTextHash.js";

export interface LinkedCopyNodeSynchronizerInput {
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    /** Source node id → its title at the copy's last sync. */
    previousTitles: Map<string, string | undefined>;
}

interface MappedData {
    data: Record<string, unknown>;
    missingTranslation: boolean;
}

/** Syncs one linked copy node from its source node. */
export class LinkedCopyNodeSynchronizer {
    /**
     * A linked copy node synced from its source node: structure fields, data and non-translatable
     * fields from the source; title (unless untranslated), translatable fields and overrides kept.
     */
    static sync(
        copyNode: NavigationMenuNode,
        sourceNode: NavigationMenuNode,
        input: LinkedCopyNodeSynchronizerInput
    ): NavigationMenuNode {
        const { getType, mapped, translatableFieldIds } = input;
        const mappedNode = mapped.get(sourceNode.id);
        const { data, missingTranslation } = LinkedCopyNodeSynchronizer.mapData(
            sourceNode,
            mappedNode
        );
        const node: NavigationMenuNode = {
            ...copyNode,
            type: sourceNode.type,
            hidden: sourceNode.hidden,
            openIn: sourceNode.openIn,
            expandPlacement: sourceNode.expandPlacement,
            data,
            targetTitle: CopyTargetTitle.of(sourceNode, mappedNode),
            overrides: LinkedCopyNodeSynchronizer.syncOverrides(copyNode, sourceNode, getType),
            extensions: LinkedCopyNodeSynchronizer.syncExtensions(
                copyNode,
                sourceNode,
                translatableFieldIds
            ),
            children: [],
            sourceNodeId: sourceNode.id,
            missingTranslation: missingTranslation || undefined
        };

        const textHash = NodeTextHash.from(sourceNode, translatableFieldIds).toString();
        if (textHash !== copyNode.sourceTextHash) {
            node.sourceTextHash = textHash;
            node.needsTranslation = true;
            const titleBefore = input.previousTitles.get(sourceNode.id);
            node.sourceTitleBefore =
                titleBefore && titleBefore !== (sourceNode.title ?? "") ? titleBefore : undefined;
            // An untranslated title follows the source.
            if (copyNode.needsTranslation && titleBefore && copyNode.title === titleBefore) {
                node.title = sourceNode.title;
            }
        }

        // Task-only repair: a node that needs a title takes the source's.
        const type = getType(node.type);
        if (type?.titleRequired(node) && !(node.title ?? "").trim() && sourceNode.title) {
            node.title = sourceNode.title;
            node.needsTranslation = true;
        }

        const content = LinkedCopyNodeSynchronizer.contentOf(node);
        const copyContent = LinkedCopyNodeSynchronizer.contentOf(copyNode);
        if (!MenuValue.equals(content, copyContent)) {
            node.changedBySync = true;
        }
        return LinkedCopyNodeSynchronizer.withoutUndefined(node);
    }

    private static withoutUndefined(node: NavigationMenuNode): NavigationMenuNode {
        const result: NavigationMenuNode = { ...node };
        for (const key of Object.keys(result)) {
            if (Reflect.get(result, key) === undefined) {
                Reflect.deleteProperty(result, key);
            }
        }
        return result;
    }

    /** An absent mapping keeps the source data; `null` keeps it and flags `missingTranslation`. */
    private static mapData(
        sourceNode: NavigationMenuNode,
        mappedNode: MappedNode | null | undefined
    ): MappedData {
        if (mappedNode === null) {
            return { data: sourceNode.data, missingTranslation: true };
        }
        return { data: mappedNode?.data ?? sourceNode.data, missingTranslation: false };
    }

    /** Non-translatable fields from the source, translatable fields from the copy. */
    private static syncExtensions(
        copyNode: NavigationMenuNode,
        sourceNode: NavigationMenuNode,
        translatableFieldIds: string[]
    ): Record<string, unknown> {
        const extensions: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(sourceNode.extensions)) {
            if (!translatableFieldIds.includes(key)) {
                extensions[key] = value;
            }
        }
        for (const key of translatableFieldIds) {
            if (Object.hasOwn(copyNode.extensions, key)) {
                extensions[key] = copyNode.extensions[key];
            }
        }
        return extensions;
    }

    /** The copy's overrides; on a type change only the keys the new type lists. */
    private static syncOverrides(
        copyNode: NavigationMenuNode,
        sourceNode: NavigationMenuNode,
        getType: NodeTypeLookup
    ): Record<string, unknown> | undefined {
        if (!copyNode.overrides || copyNode.type === sourceNode.type) {
            return copyNode.overrides;
        }
        const keys = (getType(sourceNode.type)?.overridableSettings ?? []).map(
            setting => setting.overrideKey
        );
        const overrides: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(copyNode.overrides)) {
            if (keys.includes(key)) {
                overrides[key] = value;
            }
        }
        return Object.keys(overrides).length > 0 ? overrides : undefined;
    }

    private static contentOf(node: NavigationMenuNode): NavigationMenuNode {
        return {
            ...node,
            changedBySync: undefined,
            targetTitle: undefined,
            children: []
        };
    }
}
