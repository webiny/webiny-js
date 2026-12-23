import type { MenuRuleArea } from "./MenuRuleArea.js";

export interface ListPreviewNode {
    key: string;
    title: string;
    url: string | null;
    reason: string | null;
}

export interface ListNodeQueryError {
    code: string;
    field: string;
    area?: MenuRuleArea | null;
    message: string;
}

export interface ListNodePreviewIssue {
    path: string;
    code: string;
    message: string;
}

export interface ListNodePreview {
    nodeId: string;
    nodes: ListPreviewNode[];
    totalCount: number | null;
    queryError: ListNodeQueryError | null;
    issues: ListNodePreviewIssue[];
}
