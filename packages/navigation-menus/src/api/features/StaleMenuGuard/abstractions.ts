import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { MenuLastSave } from "~/api/domain/MenuEditToken.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { NavigationMenuStaleError } from "~/api/domain/errors.js";

export interface IStaleMenuGuard {
    /** `current` is built from the latest revision; `token` is what the editor loaded. */
    check(
        current: MenuEditToken,
        token: MenuEditToken,
        lastSave: MenuLastSave
    ): Result<void, NavigationMenuStaleError>;
    fromChanged(error: NavigationMenuChangedError, token: MenuEditToken): NavigationMenuStaleError;
}

export const StaleMenuGuard = createAbstraction<IStaleMenuGuard>("NavigationMenus/StaleMenuGuard");

export namespace StaleMenuGuard {
    export type Interface = IStaleMenuGuard;
}
