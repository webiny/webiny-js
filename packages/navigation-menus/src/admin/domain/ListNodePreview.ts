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

/** `totalCount` is unused in 7b (7c). */
export interface ListNodePreview {
    nodeId: string;
    nodes: ListPreviewNode[];
    totalCount: number | null;
    queryError: ListNodeQueryError | null;
}
