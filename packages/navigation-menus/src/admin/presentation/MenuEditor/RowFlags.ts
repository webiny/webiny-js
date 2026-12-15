import type { TagProps } from "@webiny/admin-ui";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { STATUS_LIGHT } from "~/admin/presentation/statusTag.js";
import { STATUS_STRONG } from "~/admin/presentation/statusTag.js";

/** A status word on a tree row; existing admin-ui `Tag` variants only. */
export interface RowTag {
    text: string;
    variant: TagProps["variant"];
    /** "reviewed": the tag's dismiss marks the node as reviewed; null: not dismissible. */
    dismiss: "reviewed" | null;
}

export interface RowFlagsInput {
    node: EditorNode;
    known: boolean;
    expands: boolean;
    /** `getMenuBuildStatus.nodeIssues[nodeId]` (latest revision only). */
    issues: MenuNodeIssue[];
    /** The preview's query error of a list node; shown only with `expands` and `previewLoaded`. */
    queryError: ListNodeQueryError | null;
    hasValidationIssues: boolean;
    /** The node's data form keeps a condition without a value; shown without validation issues. */
    incomplete: boolean;
    /** All descendants of a collapsed node with children; null otherwise. */
    collapsedDescendants: number | null;
    /** The last generated count of a collapsed list node; null when open or never read. */
    collapsedGenerated: number | null;
    /** The node is expanded and its preview loaded. */
    previewLoaded: boolean;
    /** The node is in a copy menu. */
    isCopy: boolean;
    /** The sync tags carry a dismiss that marks the node as reviewed. */
    dismissible: boolean;
}

export const DESTRUCTIVE: TagProps["variant"] = "destructive-light";
export const MUTED: TagProps["variant"] = "neutral-muted";
export const WARNING: TagProps["variant"] = "warning-light";
export const ACCENT: TagProps["variant"] = "accent-light";
export const SUCCESS: TagProps["variant"] = "success-light";
export const FIX_ERRORS_TEXT = "Fix errors";
export const INCOMPLETE_TEXT = "Incomplete";
export const UNKNOWN_TYPE_TEXT = "Unknown type";
export const BROKEN_TEXT = "Broken";
export const URL_NOT_BUILT_TEXT = "URL not built";
export const RULE_INVALID_TEXT = "Rule invalid";
export const NEEDS_TRANSLATION_TEXT = "Needs translation";
export const MISSING_TRANSLATION_TEXT = "Missing translation";
export const MOVED_BY_SYNC_TEXT = "Moved by sync";
export const CHANGED_BY_SYNC_TEXT = "Changed by sync";
export const ADDED_IN_COPY_TEXT = "Added in this copy";
const INLINE_LIST_TEXT = "List · in line";
const HIDDEN_TEXT = "Hidden";
const URL_OVERRIDE_TEXT = "URL override";

export const PREVIEW_TAG: RowTag = { text: "Preview", variant: STATUS_LIGHT, dismiss: null };

/** The status tags of one tree row, in the order the row shows them. */
export class RowFlags {
    public static of(input: RowFlagsInput): RowTag[] {
        const { node } = input;
        const tags: RowTag[] = [];
        // The build and the preview can report the same query reason; it shows once.
        const add = (
            text: string,
            variant: TagProps["variant"],
            dismiss: RowTag["dismiss"] = null
        ): void => {
            if (!tags.some(tag => tag.text === text)) {
                tags.push({ text, variant, dismiss });
            }
        };

        if (input.hasValidationIssues) {
            add(FIX_ERRORS_TEXT, DESTRUCTIVE);
        } else if (input.incomplete) {
            add(INCOMPLETE_TEXT, WARNING);
        }
        if (!input.known) {
            add(UNKNOWN_TYPE_TEXT, DESTRUCTIVE);
        }
        // The build and the preview can name the rule's area in only one of them; both show it.
        let area = input.queryError?.area ?? null;
        if (!area) {
            area =
                input.issues.find(issue => issue.code === "queryInvalid" && issue.area)?.area ??
                null;
        }
        for (const issue of input.issues) {
            const text = RowFlags.issueText(issue, area);
            if (text !== null) {
                add(text, DESTRUCTIVE);
            }
        }
        // A node retyped away from a list type can keep a stale preview entry.
        if (input.queryError && input.expands && input.previewLoaded) {
            const text = RowFlags.queryInvalidText(
                input.queryError.code,
                input.queryError.field,
                area
            );
            add(text, DESTRUCTIVE);
        }
        // Copy-only flags: a detached copy keeps them in its tree, so an original never shows them.
        if (input.isCopy && node.needsTranslation) {
            add(NEEDS_TRANSLATION_TEXT, WARNING);
        }
        if (input.isCopy && node.missingTranslation) {
            add(MISSING_TRANSLATION_TEXT, ACCENT);
        }
        if (input.isCopy && !node.sourceNodeId) {
            add(ADDED_IN_COPY_TEXT, SUCCESS);
        }
        const dismiss = input.dismissible ? "reviewed" : null;
        if (input.isCopy && node.movedBySync) {
            add(MOVED_BY_SYNC_TEXT, STATUS_LIGHT, dismiss);
        } else if (input.isCopy && node.changedBySync) {
            add(CHANGED_BY_SYNC_TEXT, STATUS_STRONG, dismiss);
        }
        if (input.expands && node.expandPlacement === "inline") {
            add(INLINE_LIST_TEXT, MUTED);
        }
        if (node.overrides && Object.keys(node.overrides).length > 0) {
            add(URL_OVERRIDE_TEXT, MUTED);
        }
        if (node.hidden) {
            add(HIDDEN_TEXT, MUTED);
        }
        if (input.collapsedDescendants !== null) {
            const collapsed = String(input.collapsedDescendants);
            add(collapsed, STATUS_STRONG);
        }
        if (input.collapsedGenerated !== null) {
            add(`${input.collapsedGenerated} generated`, STATUS_STRONG);
        }
        return tags;
    }

    /**
     * "Rule invalid: <area>" when the API names the area; otherwise "Rule invalid: <reason>". A reason
     * outside the known ones shows "Rule invalid" alone, and an empty field name leaves the field
     * part out.
     */
    private static queryInvalidText(
        reason: string | undefined,
        field: string | undefined,
        area: string | null | undefined
    ): string {
        if (area) {
            return `${RULE_INVALID_TEXT}: ${area}`;
        }
        const name = field ? ` ${field}` : "";
        if (reason === "fieldRemoved") {
            return `${RULE_INVALID_TEXT}: field${name} removed`;
        }
        if (reason === "fieldTypeChanged") {
            return `${RULE_INVALID_TEXT}: field${name} changed type`;
        }
        if (reason === "operatorNotAllowed") {
            if (field) {
                return `${RULE_INVALID_TEXT}: operator not allowed on ${field}`;
            }
            return `${RULE_INVALID_TEXT}: operator not allowed`;
        }
        return RULE_INVALID_TEXT;
    }

    /** `unknownType` is the `known` flag's tag; codes outside the known ones show nothing. */
    private static issueText(issue: MenuNodeIssue, area: string | null): string | null {
        switch (issue.code) {
            case "notLive":
                return BROKEN_TEXT;
            case "urlNotBuilt":
                return URL_NOT_BUILT_TEXT;
            case "generatedUrlNotBuilt":
                return `${issue.count ?? 0} URLs not built`;
            case "queryInvalid":
                return RowFlags.queryInvalidText(issue.reason, issue.field, area);
            default:
                return null;
        }
    }
}
