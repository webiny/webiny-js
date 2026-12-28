import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";

export class MenuWatchIds {
    static collect(tree: NavigationMenuNode[], getType: NodeTypeLookup): string[] {
        const watchIds: string[] = [];
        MenuWatchIds.collectLevel(tree, getType, watchIds);
        return watchIds;
    }

    private static collectLevel(
        nodes: NavigationMenuNode[],
        getType: NodeTypeLookup,
        watchIds: string[]
    ): void {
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
            MenuWatchIds.collectLevel(node.children, getType, watchIds);
        }
    }
}
