import { createMethod } from "../../utils/createMethod.js";
import { getNavigationMenuSchema } from "./schemas.js";
import { fetchNavigationMenu } from "./fetchNavigationMenu.js";
import type { GetNavigationMenuParams } from "./fetchNavigationMenu.js";

export type { GetNavigationMenuParams };

export const getNavigationMenu = createMethod(
    getNavigationMenuSchema,
    async (config, fetchFn, params) =>
        fetchNavigationMenu<Record<string, unknown>>(
            config,
            fetchFn,
            params as GetNavigationMenuParams
        )
);
