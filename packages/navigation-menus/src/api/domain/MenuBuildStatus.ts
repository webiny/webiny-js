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

export type MenuBuildStopReason = "stopped" | "interrupted";

export interface MenuBuildStatus {
    building: boolean;
    outdated: boolean;
    stopReason: MenuBuildStopReason | null;
    slugConflict: boolean;
    languages: MenuBuildLanguageStatus[];
    nodeIssues: NavigationNodeIssues;
    targetTitles: NavigationTargetTitles;
    codeChanges: FingerprintChange[];
}
