import type { MenuRuleArea } from "./MenuRuleArea.js";

export interface MenuBuildError {
    message: string;
    at: string;
}

export interface MenuBuildLanguage {
    menuId: string;
    language: string | null;
    builtAt: string | null;
    error: MenuBuildError | null;
}

export interface MenuNodeIssue {
    code: string;
    reason?: string;
    field?: string;
    area?: MenuRuleArea;
    count?: number;
}

/** Why an outdated build stopped: a user stopped it, or it did not finish. */
export type MenuBuildStopReason = "stopped" | "interrupted";

export interface MenuBuildStatus {
    building: boolean;
    outdated: boolean;
    /** Null unless outdated. */
    stopReason: MenuBuildStopReason | null;
    slugConflict: boolean;
    languages: MenuBuildLanguage[];
    nodeIssues: Record<string, MenuNodeIssue[]>;
}
