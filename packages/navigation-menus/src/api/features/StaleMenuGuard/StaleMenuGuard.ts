import { Result } from "@webiny/feature/api";
import { StaleMenuGuard as GuardAbstraction } from "./abstractions.js";
import { NavigationMenuStaleError } from "~/api/domain/errors.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";

class StaleMenuGuardImpl implements GuardAbstraction.Interface {
    check(current: MenuEditToken, token: MenuEditToken): Result<void, NavigationMenuStaleError> {
        if (current.systemStamp !== token.systemStamp) {
            return Result.fail(new NavigationMenuStaleError("sync"));
        }
        if (
            current.savedOn !== token.savedOn ||
            current.latestRevisionId !== token.latestRevisionId ||
            current.publishedRevisionId !== token.publishedRevisionId
        ) {
            return Result.fail(new NavigationMenuStaleError("editor"));
        }
        return Result.ok();
    }
}

export const StaleMenuGuard = GuardAbstraction.createImplementation({
    implementation: StaleMenuGuardImpl,
    dependencies: []
});
