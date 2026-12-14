import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { nodeTextHash } from "./nodeTextHash.js";
import { deepEqual } from "./tree.js";

export interface SyncLinkedCopyNodeInput {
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

const withoutUndefined = (node: NavigationMenuNode): NavigationMenuNode => {
    const result: Record<string, unknown> = { ...node };
    for (const key of Object.keys(result)) {
        if (result[key] === undefined) {
            delete result[key];
        }
    }
    return result as unknown as NavigationMenuNode;
};

/** An absent mapping keeps the source data; `null` keeps it and flags `missingTranslation`. */
const mapData = (sourceNode: NavigationMenuNode, mapped: MappedNodeData): MappedData => {
    const data = mapped.get(sourceNode.id);
    if (data === null) {
        return { data: sourceNode.data, missingTranslation: true };
    }
    return { data: data ?? sourceNode.data, missingTranslation: false };
};

/** Non-translatable fields from the source, translatable fields from the copy. */
const syncExtensions = (
    copyNode: NavigationMenuNode,
    sourceNode: NavigationMenuNode,
    translatableFieldIds: string[]
): Record<string, unknown> => {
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
};

/** The copy's overrides; on a type change only the keys the new type lists. */
const syncOverrides = (
    copyNode: NavigationMenuNode,
    sourceNode: NavigationMenuNode,
    getType: NodeTypeLookup
): Record<string, unknown> | undefined => {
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
};

const contentOf = (node: NavigationMenuNode): NavigationMenuNode => ({
    ...node,
    changedBySync: undefined,
    children: []
});

/**
 * A linked copy node synced from its source node: structure fields, data and non-translatable
 * fields from the source; title (unless untranslated), translatable fields and overrides kept;
 * flags handled per sync rules.
 */
export const syncLinkedCopyNode = (
    copyNode: NavigationMenuNode,
    sourceNode: NavigationMenuNode,
    input: SyncLinkedCopyNodeInput
): NavigationMenuNode => {
    const { getType, mapped, translatableFieldIds } = input;
    const { data, missingTranslation } = mapData(sourceNode, mapped);
    const node: NavigationMenuNode = {
        ...copyNode,
        type: sourceNode.type,
        hidden: sourceNode.hidden,
        openIn: sourceNode.openIn,
        expandPlacement: sourceNode.expandPlacement,
        data,
        overrides: syncOverrides(copyNode, sourceNode, getType),
        extensions: syncExtensions(copyNode, sourceNode, translatableFieldIds),
        children: [],
        sourceNodeId: sourceNode.id,
        missingTranslation: missingTranslation || undefined
    };

    const textHash = nodeTextHash(sourceNode, translatableFieldIds);
    if (textHash !== copyNode.sourceTextHash) {
        node.sourceTextHash = textHash;
        node.needsTranslation = true;
        const titleBefore = input.previousTitles.get(sourceNode.id);
        node.sourceTitleBefore =
            titleBefore && titleBefore !== (sourceNode.title ?? "") ? titleBefore : undefined;
        // An untranslated title follows the source (5.9).
        if (copyNode.needsTranslation && titleBefore && copyNode.title === titleBefore) {
            node.title = sourceNode.title;
        }
    }

    // Task-only repair (5.6): a node that needs a title takes the source's.
    const type = getType(node.type);
    if (type?.titleRequired(node) && !(node.title ?? "").trim() && sourceNode.title) {
        node.title = sourceNode.title;
        node.needsTranslation = true;
    }

    if (!deepEqual(contentOf(node), contentOf(copyNode))) {
        node.changedBySync = true;
    }
    return withoutUndefined(node);
};
