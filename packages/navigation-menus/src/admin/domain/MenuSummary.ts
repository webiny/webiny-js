export interface MenuSummaryIdentity {
    id: string | null;
    displayName: string | null;
    type: string | null;
}

export interface MenuSummaryBuildError {
    message: string;
    at: string;
}

export interface MenuSummaryBuild {
    building: boolean;
    builtAt: string | null;
    error: MenuSummaryBuildError | null;
    failedLanguages: number;
    languages: number;
}

export interface MenuSummaryDuplicate {
    created: number;
    total: number;
    running: boolean;
}

export interface MenuSummaryIssues {
    broken: number;
    urlNotBuilt: number;
    unknownType: number;
    queryInvalid: number;
}

export interface MenuSummaryTranslation {
    nodes: number;
    translated: number;
    needsTranslation: number;
    missingTranslation: number;
}

export interface MenuSummary {
    menuId: string;
    title: string;
    language: string | null;
    status: string;
    version: number;
    savedOn: string;
    savedBy: MenuSummaryIdentity;
    modifiedBySync: boolean;
    groupId: string;
    slug: string;
    isRoot: boolean;
    rootMenuId: string | null;
    copyCount: number;
    syncMode: string | null;
    publishedRevisionId: string | null;
    changesPending: boolean;
    slugConflict: boolean;
    duplicating: boolean;
    duplicate: MenuSummaryDuplicate | null;
    build: MenuSummaryBuild;
    issues: MenuSummaryIssues;
    translation: MenuSummaryTranslation | null;
    syncError: MenuSummaryBuildError | null;
    needsAttention: boolean;
}

export interface MenuSummaryList {
    items: MenuSummary[];
    truncated: boolean;
}
