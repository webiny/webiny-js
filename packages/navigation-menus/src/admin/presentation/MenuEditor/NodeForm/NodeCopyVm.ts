import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { OriginalTitles } from "~/admin/presentation/MenuEditor/CopyEditor/OriginalTitles.js";

export interface NodeCopyInput {
    node: EditorNode;
    editable: boolean;
    readOnlyReason: string | null;
    originalTitles: OriginalTitles;
    sourceLanguageLabel: string;
    languageLabel: string;
    typeLabel: (type: string) => string;
    issues: MenuNodeIssue[];
    pickText: string | null;
}

export interface NodeProblemVm {
    variant: "warning" | "info";
    text: string;
    actionText: string | null;
}

export interface NodeCopyVm {
    originalTitle: string | null;
    originalTitleLabel: string;
    originalUsesTypeTitle: string | null;
    wasText: string | null;
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
    marksDisabled: boolean;
    readOnlyReason: string | null;
    problem: NodeProblemVm | null;
    lockNonTranslatable: boolean;
}
