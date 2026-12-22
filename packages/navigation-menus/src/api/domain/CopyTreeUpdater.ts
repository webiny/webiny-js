import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { CopyTreeChange } from "./CopyTreeChange.js";
import { CopyTreeRemapper } from "./CopyTreeRemapper.js";
import { CopyTreeSynchronizer } from "./CopyTreeSynchronizer.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { MenuTree } from "./MenuTree.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";

export interface CopyTreeSync {
    /** Through `MenuTree.toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    previousSourceTree?: NavigationMenuNode[];
}

export interface CopyTreeRemap {
    /** Through `MenuTree.toSourceTree`. */
    sourceTree: NavigationMenuNode[];
    deadNodeIds: string[];
}

export interface CopyTreeUpdaterInput {
    copyTree: NavigationMenuNode[];
    sync: CopyTreeSync | null;
    remap: CopyTreeRemap | null;
    /** Source node id → the node in the copy's language. */
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
    createNodeId(): string;
}

/** Updates a language copy's tree: synced from its source, then re-mapped. */
export class CopyTreeUpdater {
    /**
     * Source nodes to map into the copy's language, or null for no mapping call: every source node
     * when the copy syncs (that covers the re-map too), else the re-map candidates.
     */
    static nodesToMap(
        copyTree: NavigationMenuNode[],
        sync: CopyTreeSync | null,
        remap: CopyTreeRemap | null
    ): NavigationMenuNode[] | null {
        if (sync) {
            return MenuTree.flatten(sync.sourceTree);
        }
        if (!remap) {
            return null;
        }
        const candidates = CopyTreeRemapper.candidates({ copyTree, ...remap });
        return candidates.length > 0 ? candidates : null;
    }

    /** The copy's tree synced from its source, then re-mapped. */
    static update(input: CopyTreeUpdaterInput): CopyTreeChange {
        const { sync, remap, mapped } = input;
        let change: CopyTreeChange = { tree: input.copyTree, changed: false };
        if (sync) {
            change = CopyTreeSynchronizer.sync({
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
            const remapped = CopyTreeRemapper.remap({ copyTree: change.tree, ...remap }, mapped);
            change = { tree: remapped.tree, changed: change.changed || remapped.changed };
        }
        return change;
    }
}
