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

/** One reason the node is not expanded, as the API's validation issue reports it. */
export interface ListNodePreviewIssue {
    path: string;
    code: string;
    message: string;
}

/** A node with `issues` is not expanded (`nodes` is empty). */
export interface ListNodePreview {
    nodeId: string;
    nodes: ListPreviewNode[];
    totalCount: number | null;
    queryError: ListNodeQueryError | null;
    issues: ListNodePreviewIssue[];
}
