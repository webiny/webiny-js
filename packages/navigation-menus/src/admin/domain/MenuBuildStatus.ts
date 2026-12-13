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

export interface MenuBuildStatus {
    building: boolean;
    outdated: boolean;
    slugConflict: boolean;
    languages: MenuBuildLanguage[];
    nodeIssues: Record<string, MenuNodeIssue[]>;
}
