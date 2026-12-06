import type { WebinyConfig } from "./types.js";
import type { HttpError, ApiError, NetworkError, ValidationError } from "./errors.js";
import type { Result } from "./Result.js";
import type { NavigationMenu } from "./methods/navigationMenus/navigationMenusTypes.js";
import type { GetNavigationMenuParams } from "./methods/navigationMenus/getNavigationMenu.js";
import { getNavigationMenu as getNavigationMenuFn } from "./methods/navigationMenus/getNavigationMenu.js";

type NavigationMenusError = HttpError | ApiError | NetworkError | ValidationError;

/**
 * Navigation menus: read a built menu as a tree for rendering a website.
 */
export class NavigationMenusSdk {
    private readonly config: WebinyConfig;
    private readonly fetchFn: typeof fetch;

    constructor(config: WebinyConfig) {
        this.config = config;
        this.fetchFn = config.fetch || fetch;
    }

    async getNavigationMenu(
        params: GetNavigationMenuParams
    ): Promise<Result<NavigationMenu, NavigationMenusError>> {
        return getNavigationMenuFn(this.config, this.fetchFn, params);
    }
}
