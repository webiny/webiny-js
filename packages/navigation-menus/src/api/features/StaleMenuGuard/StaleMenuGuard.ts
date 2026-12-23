import { Result } from "@webiny/feature/api";
import { StaleMenuGuard as GuardAbstraction } from "./abstractions.js";
import { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { NavigationMenuChangedError } from "~/api/domain/errors.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import type { MenuLastSave } from "~/api/domain/MenuEditToken.js";

class StaleMenuGuardImpl implements GuardAbstraction.Interface {
    check(
        current: MenuEditToken,
        token: MenuEditToken,
        lastSave: MenuLastSave
    ): Result<void, NavigationMenuStaleError> {
        if (current.systemStamp !== token.systemStamp) {
            return Result.fail(new NavigationMenuStaleError("sync"));
        }
        if (
            current.savedOn !== token.savedOn ||
            current.latestRevisionId !== token.latestRevisionId
        ) {
            return Result.fail(new NavigationMenuStaleError("editor", lastSave));
        }
        if (current.publishedRevisionId !== token.publishedRevisionId) {
            return Result.fail(new NavigationMenuStaleError("publish"));
        }
        return Result.ok();
    }

    fromChanged(error: NavigationMenuChangedError, token: MenuEditToken): NavigationMenuStaleError {
        const { latest } = error.data;
        if (!latest) {
            return new NavigationMenuStaleError("editor");
        }
        if (latest.systemStamp !== token.systemStamp) {
            return new NavigationMenuStaleError("sync");
        }
        return new NavigationMenuStaleError("editor", latest);
    }
}

export const StaleMenuGuard = GuardAbstraction.createImplementation({
    implementation: StaleMenuGuardImpl,
    dependencies: []
});
