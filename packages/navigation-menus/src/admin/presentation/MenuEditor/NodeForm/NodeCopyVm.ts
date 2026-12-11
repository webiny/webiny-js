import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { FlaggedPositionVm } from "../CopyEditor/abstractions.js";
import type { OriginalTitles } from "../CopyEditor/OriginalTitles.js";

/** What `NodeCopy` is built from. */
export interface NodeCopyInput {
    node: EditorNode;
    editable: boolean;
    /** Why the editor is read-only; null when it is not, and while it is saving. */
    readOnlyReason: string | null;
    originalTitles: OriginalTitles;
    sourceLanguageLabel: string;
    languageLabel: string;
    typeLabel: (type: string) => string;
    issues: MenuNodeIssue[];
    flaggedPosition: FlaggedPositionVm | null;
    /** The registration's `pickText` ("Pick a page"); null when the type has none. */
    pickText: string | null;
}

export interface NodeProblemVm {
    variant: "warning" | "info";
    text: string;
    /** The alert's action ("Pick a page"); null for none. */
    actionText: string | null;
}

/** The copy parts of the node form (7f Decision 11). */
export interface NodeCopyVm {
    /** The original's title; null for a copy-only node, a missing original and an empty title. */
    originalTitle: string | null;
    originalTitleLabel: string;
    /** Set when the original's node has no title: "Uses the <type> title". */
    originalUsesTypeTitle: string | null;
    /** The title's description after a sync changed the original's title; null without one. */
    wasText: string | null;
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
    /** The marks and the walk are shown but the editor does not accept edits. */
    marksDisabled: boolean;
    /** Why the marks are disabled; null while saving. */
    readOnlyReason: string | null;
    /** "Node 2 of 5 flagged", "5 flagged" or "" without flagged nodes. */
    flaggedText: string;
    problem: NodeProblemVm | null;
    /** A node from the original: its non-translatable fields are replaced by the next sync. */
    lockNonTranslatable: boolean;
}
