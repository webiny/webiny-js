import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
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
