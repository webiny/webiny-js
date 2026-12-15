import type { NavigationMenuNode } from "./navigationMenusTypes.js";
import type { NavigationMenuTreeNode } from "./navigationMenusTypes.js";

export class NavigationMenuNodeTree {
    private constructor() {}

    /**
     * The server guarantees unique node ids (parent id + key) and outputs parents first,
     * so duplicate and orphan handling here is defensive only.
     * A repeated id is ignored: the first node with an id wins.
     */
    static fromNodes<TExtensions>(
        flat: NavigationMenuNode<TExtensions>[]
    ): NavigationMenuTreeNode<TExtensions>[] {
        const byId = new Map<string, NavigationMenuTreeNode<TExtensions>>();
        const parentIds = new Map<string, string | null>();
        for (const { parentId, ...rest } of flat) {
            if (byId.has(rest.id)) {
                continue;
            }
            byId.set(rest.id, { ...rest, children: [] });
            parentIds.set(rest.id, parentId);
        }
        const roots: NavigationMenuTreeNode<TExtensions>[] = [];
        for (const [id, node] of byId) {
            const parentId = parentIds.get(id) ?? null;
            const parent = parentId === null ? undefined : byId.get(parentId);
            (parent ? parent.children : roots).push(node);
        }
        return roots;
    }
}
