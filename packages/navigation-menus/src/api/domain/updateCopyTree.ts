import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { remapCandidates, remapCopyTree } from "./remapCopyTree.js";
import { syncCopyTree } from "./syncCopyTree.js";
import type { CopyTreeChange } from "./syncCopyTree.js";
import { flattenNodes } from "./tree.js";

export interface CopyTreeSync {
    /** Through `toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    previousSourceTree?: NavigationMenuNode[];
}

export interface CopyTreeRemap {
    /** Through `toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    deadNodeIds: string[];
}

export interface UpdateCopyTreeInput {
    copyTree: NavigationMenuNode[];
    sync: CopyTreeSync | null;
    remap: CopyTreeRemap | null;
    /** Source node id → data in the copy's language. */
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    createNodeId(): string;
}

/**
 * Source nodes to map into the copy's language, or null for no mapping call: every source node
 * when the copy syncs (that covers the re-map too), else the re-map candidates.
 */
export const copyTreeNodesToMap = (
    copyTree: NavigationMenuNode[],
    sync: CopyTreeSync | null,
    remap: CopyTreeRemap | null
): NavigationMenuNode[] | null => {
    if (sync) {
        return flattenNodes(sync.sourceTree);
    }
    if (!remap) {
        return null;
    }
    const candidates = remapCandidates({ copyTree, ...remap });
    return candidates.length > 0 ? candidates : null;
};

/** The copy's tree synced from its source, then re-mapped (spec 5.5). */
export const updateCopyTree = (input: UpdateCopyTreeInput): CopyTreeChange => {
    const { sync, remap, mapped } = input;
    let change: CopyTreeChange = { tree: input.copyTree, changed: false };
    if (sync) {
        change = syncCopyTree({
            sourceTree: sync.sourceTree,
            previousSourceTree: sync.previousSourceTree,
            copyTree: input.copyTree,
            mapped,
            getType: input.getType,
            translatableFieldIds: input.translatableFieldIds,
            createNodeId: input.createNodeId
        });
    }
    if (remap) {
        const remapped = remapCopyTree({ copyTree: change.tree, ...remap }, mapped);
        change = { tree: remapped.tree, changed: change.changed || remapped.changed };
    }
    return change;
};
