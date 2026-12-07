import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import { mapValidationIssues } from "../mapValidationIssues.js";

/** The preview issues that mark a form field (Decision 9). */
export interface PreviewFieldErrors {
    title: string | null;
    /** By `data` key, the exact path after `data.` (`where.AND.1.region`, `sort.0`, `limit`). */
    data: Record<string, string>;
}

/**
 * The node's preview issues through the save issue rule (`mapValidationIssues`, preflight F6):
 * the `title` and `data.*` tails; the rest is the preview widget's.
 */
export const previewFieldErrors = (
    nodeId: string,
    issues: ListNodePreviewIssue[]
): PreviewFieldErrors => {
    const mapped = mapValidationIssues(issues.map(issue => ({ ...issue, nodeId })));
    const nodeIssues = mapped.byNode[nodeId];
    return { title: nodeIssues?.title ?? null, data: nodeIssues?.data ?? {} };
};
