import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import { ValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";

export class PreviewFieldErrors {
    private constructor(
        public readonly title: string | null,
        public readonly data: Record<string, string>
    ) {}

    public static of(nodeId: string, issues: ListNodePreviewIssue[]): PreviewFieldErrors {
        const withNode = issues.map(issue => ({ ...issue, nodeId }));
        const mapped = ValidationIssues.map(withNode);
        const nodeIssues = mapped.byNode[nodeId];
        return new PreviewFieldErrors(nodeIssues?.title ?? null, nodeIssues?.data ?? {});
    }
}
