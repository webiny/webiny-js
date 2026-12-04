import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { walkNodes } from "./tree.js";

/**
 * Source node id → the copy node linked to it: the first one in tree order, tombstones skipped.
 * A second node linked to the same source node counts as copy-only.
 */
export const linkedCopyNodes = (
    copyTree: NavigationMenuNode[]
): Map<string, NavigationMenuNode> => {
    const linked = new Map<string, NavigationMenuNode>();
    walkNodes(copyTree, node => {
        if (node.excludedFromSync || node.sourceNodeId === undefined) {
            return;
        }
        if (!linked.has(node.sourceNodeId)) {
            linked.set(node.sourceNodeId, node);
        }
    });
    return linked;
};
