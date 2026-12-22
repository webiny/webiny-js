import { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { NavigationMenuPersistenceError } from "./errors.js";
import { FlatNodes } from "./FlatNodes.js";
import type { NavigationMenu } from "./NavigationMenu.js";
import type { StoredNavigationMenu } from "./StoredNavigationMenu.js";

/** Builds the tree of a stored menu; a broken node list is a persistence failure. */
export class StoredMenuReader {
    static toMenu(
        stored: StoredNavigationMenu
    ): Result<NavigationMenu, NavigationMenuPersistenceError> {
        const { nodes, ...menu } = stored;
        try {
            const tree = FlatNodes.toTree<NavigationMenuNode>(nodes);
            return Result.ok({ ...menu, tree });
        } catch (error) {
            const failure = NavigationMenuPersistenceError.from(error);
            return Result.fail(failure);
        }
    }

    static toMenus(
        stored: StoredNavigationMenu[]
    ): Result<NavigationMenu[], NavigationMenuPersistenceError> {
        const menus: NavigationMenu[] = [];
        for (const item of stored) {
            const result = StoredMenuReader.toMenu(item);
            if (result.isFail()) {
                return Result.fail(result.error);
            }
            menus.push(result.value);
        }
        return Result.ok(menus);
    }
}
