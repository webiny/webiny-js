import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";

/** Watch ids of a tree's nodes; tombstones (`excludedFromSync`) and their subtrees watch nothing. */
export function collectWatchIds(tree: NavigationMenuNode[], getType: NodeTypeLookup): string[] {
    const watchIds: string[] = [];
    const collect = (nodes: NavigationMenuNode[]) => {
        for (const node of nodes) {
            if (node.excludedFromSync) {
                continue;
            }
            const type = getType(node.type);
            if (type) {
                for (const watchId of type.watchIds(node)) {
                    if (!watchIds.includes(watchId)) {
                        watchIds.push(watchId);
                    }
                }
            }
            collect(node.children);
        }
    };
    collect(tree);
    return watchIds;
}
