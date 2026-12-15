import { Result } from "../../Result.js";
import { createMethod } from "../../utils/createMethod.js";
import { getNavigationMenuSchema } from "./schemas.js";
import { fetchNavigationMenu } from "./fetchNavigationMenu.js";
import { NavigationMenuNodeTree } from "./NavigationMenuNodeTree.js";
import type { NavigationMenuTree } from "./navigationMenusTypes.js";

export const getNavigationMenuTree = createMethod(
    getNavigationMenuSchema,
    async (config, fetchFn, params) => {
        const result = await fetchNavigationMenu<Record<string, unknown>>(config, fetchFn, params);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const { nodes, ...menu } = result.value;
        const tree: NavigationMenuTree = {
            ...menu,
            nodes: NavigationMenuNodeTree.fromNodes(nodes)
        };
        return Result.ok(tree);
    }
);
