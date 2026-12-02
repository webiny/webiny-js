import type {
    INavigationNodeType,
    NavigationMenuNode
} from "@webiny/api-core/features/navigationMenus/index.js";
import { flattenNodes } from "~/api/domain/tree.js";

export function collectWatchIds(
    tree: NavigationMenuNode[],
    getType: (type: string) => INavigationNodeType | undefined
): string[] {
    const watchIds: string[] = [];
    for (const node of flattenNodes(tree)) {
        const type = getType(node.type);
        if (!type) {
            continue;
        }
        for (const watchId of type.watchIds(node)) {
            if (!watchIds.includes(watchId)) {
                watchIds.push(watchId);
            }
        }
    }
    return watchIds;
}
