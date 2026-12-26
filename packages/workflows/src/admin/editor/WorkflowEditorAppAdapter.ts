import type { ReactNode } from "react";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { IReviewContentAdapter } from "~/admin/review/content/IReviewContentAdapter.js";

export interface WorkflowEditorAppAdapter {
    appKind: WorkflowAppKind;
    panelLabel: string;
    appliesToLabel: string;
    init(): Promise<void>;
    renderModelIcon(modelId: string): ReactNode;
    getFolderType(modelId: string | null): string;
    contentAdapter: IReviewContentAdapter;
}
