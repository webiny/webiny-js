export interface ListPreviewNode {
    key: string;
    title: string;
    url: string | null;
    reason: string | null;
}

export interface ListNodeQueryError {
    code: string;
    field: string;
    message: string;
}

/** One reason the node is not expanded, as the API's validation issue reports it. */
export interface ListNodePreviewIssue {
    path: string;
    code: string;
    message: string;
}

/** `totalCount` is unused in 7b (7c). A node with `issues` is not expanded (`nodes` is empty). */
export interface ListNodePreview {
    nodeId: string;
    nodes: ListPreviewNode[];
    totalCount: number | null;
    queryError: ListNodeQueryError | null;
    issues: ListNodePreviewIssue[];
}
