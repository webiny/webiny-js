import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { stripSyncFields } from "./stripSyncFields.js";

export const toSourceTree = (tree: NavigationMenuNode[]): NavigationMenuNode[] => {
    const result: NavigationMenuNode[] = [];
    for (const node of tree) {
        if (node.excludedFromSync) {
            continue;
        }
        result.push({ ...stripSyncFields(node), children: toSourceTree(node.children) });
    }
    return result;
};
