import type { WebinyConfig } from "./types.js";
import type { HttpError } from "./errors.js";
import type { ApiError } from "./errors.js";
import type { NetworkError } from "./errors.js";
import type { ValidationError } from "./errors.js";
import type { Result } from "./Result.js";
import type { NavigationMenu } from "./methods/navigationMenus/navigationMenusTypes.js";
import type { NavigationMenuTree } from "./methods/navigationMenus/navigationMenusTypes.js";
import type { GetNavigationMenuParams } from "./methods/navigationMenus/getNavigationMenu.js";
import { getNavigationMenu as getNavigationMenuFn } from "./methods/navigationMenus/getNavigationMenu.js";
import { getNavigationMenuTree as getNavigationMenuTreeFn } from "./methods/navigationMenus/getNavigationMenuTree.js";

type NavigationMenusError = HttpError | ApiError | NetworkError | ValidationError;

/**
 * Navigation menus: read a built menu as a flat list or a tree for rendering a website.
 */
export class NavigationMenusSdk {
    private readonly config: WebinyConfig;
    private readonly fetchFn: typeof fetch;

    constructor(config: WebinyConfig) {
        this.config = config;
        this.fetchFn = config.fetch || fetch;
    }

    async getNavigationMenu<TExtensions = Record<string, unknown>>(
        params: GetNavigationMenuParams
    ): Promise<Result<NavigationMenu<TExtensions>, NavigationMenusError>> {
        return getNavigationMenuFn(this.config, this.fetchFn, params) as Promise<
            Result<NavigationMenu<TExtensions>, NavigationMenusError>
        >;
    }

    async getNavigationMenuTree<TExtensions = Record<string, unknown>>(
        params: GetNavigationMenuParams
    ): Promise<Result<NavigationMenuTree<TExtensions>, NavigationMenusError>> {
        return getNavigationMenuTreeFn(this.config, this.fetchFn, params) as Promise<
            Result<NavigationMenuTree<TExtensions>, NavigationMenusError>
        >;
    }
}
