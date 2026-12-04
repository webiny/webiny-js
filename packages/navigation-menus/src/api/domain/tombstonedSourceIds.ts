import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";

/**
 * Source ids inside a subtree whose top node a copy tombstoned, the tombstoned nodes included.
 * `tombstones` are the copy's `excludedFromSync` nodes.
 */
export const tombstonedSourceIds = (
    sourceTree: NavigationMenuNode[],
    tombstones: NavigationMenuNode[]
): Set<string> => {
    const tombstoned = new Set(tombstones.map(node => node.sourceNodeId));
    const result = new Set<string>();
    const walk = (nodes: NavigationMenuNode[], insideTombstone: boolean) => {
        for (const node of nodes) {
            const excluded = insideTombstone || tombstoned.has(node.id);
            if (excluded) {
                result.add(node.id);
            }
            walk(node.children, excluded);
        }
    };
    walk(sourceTree, false);
    return result;
};
