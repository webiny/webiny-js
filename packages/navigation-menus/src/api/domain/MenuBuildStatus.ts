import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";
import type { NavigationNodeIssues } from "~/api/domain/resolvedMenu.js";
import type { NavigationTargetTitles } from "~/api/domain/resolvedMenu.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";

export interface MenuBuildLanguageStatus {
    menuId: string;
    language?: string;
    builtAt?: string;
    error?: NavigationMenuBuildError;
}

/** Why an outdated group is not building: a user stopped it, or the build did not finish. */
export type MenuBuildStopReason = "stopped" | "interrupted";

export interface MenuBuildStatus {
    /** The group owner is alive. */
    building: boolean;
    /** Not building and the latest request was not handled by a build. */
    outdated: boolean;
    /** Null unless outdated. */
    stopReason: MenuBuildStopReason | null;
    slugConflict: boolean;
    /** Every menu of the group. */
    languages: MenuBuildLanguageStatus[];
    /** Of the requested menu's build; empty when it has none. */
    nodeIssues: NavigationNodeIssues;
    // Of the requested menu's build; empty when it has none.
    targetTitles: NavigationTargetTitles;
    /** Code changes since the requested menu's build; empty without a build. */
    codeChanges: FingerprintChange[];
}
