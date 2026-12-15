import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import { ValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";

/**
 * The node's preview issues through the save issue rule (`ValidationIssues.map`):
 * the `title` and `data.*` tails; the rest is the preview widget's.
 */
export class PreviewFieldErrors {
    private constructor(
        public readonly title: string | null,
        /** By `data` key, the exact path after `data.` (`where.AND.1.region`, `sort.0`, `limit`). */
        public readonly data: Record<string, string>
    ) {}

    public static of(nodeId: string, issues: ListNodePreviewIssue[]): PreviewFieldErrors {
        const withNode = issues.map(issue => ({ ...issue, nodeId }));
        const mapped = ValidationIssues.map(withNode);
        const nodeIssues = mapped.byNode[nodeId];
        return new PreviewFieldErrors(nodeIssues?.title ?? null, nodeIssues?.data ?? {});
    }
}
