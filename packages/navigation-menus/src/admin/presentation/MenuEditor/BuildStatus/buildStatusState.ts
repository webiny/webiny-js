import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { BuildStatusKind } from "./abstractions.js";

/** Decision 14 priority: building, identifier in use, failed, stopped, live, not built. */
export const buildStatusState = (status: MenuBuildStatus, menuId: string): BuildStatusKind => {
    if (status.building) {
        return "building";
    }
    if (status.slugConflict) {
        return "identifierInUse";
    }
    if (status.languages.some(language => language.error !== null)) {
        return "failed";
    }
    if (status.outdated) {
        return "stopped";
    }
    const own = status.languages.find(language => language.menuId === menuId);
    if (own?.builtAt) {
        return "live";
    }
    return "notBuilt";
};
