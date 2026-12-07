import { Result } from "../../Result.js";
import { createMethod } from "../../utils/createMethod.js";
import { getNavigationMenuSchema } from "./schemas.js";
import { fetchNavigationMenu } from "./fetchNavigationMenu.js";
import type { GetNavigationMenuParams } from "./fetchNavigationMenu.js";
import type {
    NavigationMenuNode,
    NavigationMenuTree,
    NavigationMenuTreeNode
} from "./navigationMenusTypes.js";

const nest = <TExtensions>(flat: NavigationMenuNode<TExtensions>[]) => {
    // The server guarantees unique node ids (parent id + key, see MenuBuilder in navigation-menus) and
    // outputs parents first, so duplicate and orphan handling here is defensive only.
    // A repeated id is ignored: the first node with an id wins.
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
};

export const getNavigationMenuTree = createMethod(
    getNavigationMenuSchema,
    async (config, fetchFn, params) => {
        const result = await fetchNavigationMenu<Record<string, unknown>>(
            config,
            fetchFn,
            params as GetNavigationMenuParams
        );
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const { nodes, ...menu } = result.value;
        const tree: NavigationMenuTree = { ...menu, nodes: nest(nodes) };
        return Result.ok(tree);
    }
);
