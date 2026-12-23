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

export interface MenuTargetTitle {
    type: string;
    data: Record<string, unknown>;
    title: string;
}

export type MenuBuildStopReason = "stopped" | "interrupted";

export interface MenuBuildStatus {
    building: boolean;
    outdated: boolean;
    stopReason: MenuBuildStopReason | null;
    slugConflict: boolean;
    languages: MenuBuildLanguage[];
    nodeIssues: Record<string, MenuNodeIssue[]>;
    targetTitles: Record<string, MenuTargetTitle>;
}
