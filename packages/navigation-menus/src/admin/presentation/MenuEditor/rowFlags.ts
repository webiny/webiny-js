import type { TagProps } from "@webiny/admin-ui";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

/** A status word on a tree row; existing admin-ui `Tag` variants only. */
export interface RowTag {
    text: string;
    variant: TagProps["variant"];
}

export interface RowFlagsInput {
    node: EditorNode;
    known: boolean;
    expands: boolean;
    /** `getMenuBuildStatus.nodeIssues[nodeId]` (latest revision only). */
    issues: MenuNodeIssue[];
    /** The preview's query error of a list node. */
    queryError: ListNodeQueryError | null;
    hasValidationIssues: boolean;
    /** All descendants of a collapsed node with children; null otherwise. */
    collapsedDescendants: number | null;
    /** `nodes.length` of a collapsed list node with generated rows; null otherwise. */
    collapsedGenerated: number | null;
}

const DESTRUCTIVE: TagProps["variant"] = "destructive-light";
const MUTED: TagProps["variant"] = "neutral-muted";
// Decisions 8, 9, 15, 16 ("Fix errors", "Hidden" and "<n> URLs not built" are placeholders).
const FIX_ERRORS_TEXT = "Fix errors";
const UNKNOWN_TYPE_TEXT = "Unknown type";
const BROKEN_TEXT = "Broken";
const URL_NOT_BUILT_TEXT = "URL not built";
const QUERY_INVALID_TEXT = "Query invalid";
const NEEDS_TRANSLATION_TEXT = "Needs translation";
const MISSING_TRANSLATION_TEXT = "Missing translation";
const MOVED_BY_SYNC_TEXT = "Moved by sync";
const INLINE_LIST_TEXT = "List · in line";
const HIDDEN_TEXT = "Hidden";

/** The tag of a generated row (Decision 15; the variant is a placeholder, designer question). */
export const GENERATED_TAG: RowTag = { text: "Generated", variant: "neutral-light" };

/**
 * "Query invalid: <reason>"; a reason Decision 15 does not name shows "Query invalid" alone, and
 * an empty field name leaves the field part out.
 */
const queryInvalidText = (reason: string | undefined, field: string | undefined): string => {
    const name = field ? ` ${field}` : "";
    if (reason === "fieldRemoved") {
        return `${QUERY_INVALID_TEXT}: field${name} removed`;
    }
    if (reason === "fieldTypeChanged") {
        return `${QUERY_INVALID_TEXT}: field${name} changed type`;
    }
    if (reason === "operatorNotAllowed") {
        return field
            ? `${QUERY_INVALID_TEXT}: operator not allowed on ${field}`
            : `${QUERY_INVALID_TEXT}: operator not allowed`;
    }
    return QUERY_INVALID_TEXT;
};

/** `unknownType` is the `known` flag's tag (Decision 8); codes not in Decision 16 show nothing. */
const issueText = (issue: MenuNodeIssue): string | null => {
    switch (issue.code) {
        case "notLive":
            return BROKEN_TEXT;
        case "urlNotBuilt":
            return URL_NOT_BUILT_TEXT;
        case "generatedUrlNotBuilt":
            return `${issue.count ?? 0} URLs not built`;
        case "queryInvalid":
            return queryInvalidText(issue.reason, issue.field);
        default:
            return null;
    }
};

/** The tags of one tree row, in display order (Decisions 8, 9, 14, 15, 16). */
export const rowFlags = (input: RowFlagsInput): RowTag[] => {
    const { node } = input;
    const tags: RowTag[] = [];
    // The build and the preview can report the same query reason; it shows once.
    const add = (text: string, variant: TagProps["variant"]): void => {
        if (!tags.some(tag => tag.text === text)) {
            tags.push({ text, variant });
        }
    };

    if (input.hasValidationIssues) {
        add(FIX_ERRORS_TEXT, DESTRUCTIVE);
    }
    if (!input.known) {
        add(UNKNOWN_TYPE_TEXT, DESTRUCTIVE);
    }
    for (const issue of input.issues) {
        const text = issueText(issue);
        if (text !== null) {
            add(text, DESTRUCTIVE);
        }
    }
    if (input.queryError) {
        add(queryInvalidText(input.queryError.code, input.queryError.field), DESTRUCTIVE);
    }
    if (node.needsTranslation) {
        add(NEEDS_TRANSLATION_TEXT, "warning-light");
    }
    if (node.missingTranslation) {
        add(MISSING_TRANSLATION_TEXT, "accent-light");
    }
    if (node.movedBySync) {
        add(MOVED_BY_SYNC_TEXT, MUTED);
    }
    if (input.expands && node.expandPlacement === "inline") {
        add(INLINE_LIST_TEXT, MUTED);
    }
    if (node.hidden) {
        add(HIDDEN_TEXT, MUTED);
    }
    if (input.collapsedGenerated !== null) {
        add(`${input.collapsedGenerated} generated`, MUTED);
    } else if (input.collapsedDescendants !== null) {
        add(String(input.collapsedDescendants), MUTED);
    }
    return tags;
};
