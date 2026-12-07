import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { QueryInvalidPreviewSignal } from "../ListPreview/abstractions.js";
import type { NodePlacement, QueryInvalidVm } from "./abstractions.js";

const QUERY_INVALID = "queryInvalid";
// Placeholders (Decision 10; "Rule invalid" vs "Query invalid" is a designer question).
const TAG = "Query invalid";
const ALERT_TITLE = "This rule is no longer valid";
const childrenText = (itemNoun: string): string =>
    `The last build skipped it, so the live menu shows none of its ${itemNoun}. The whole node is hidden on the website until you fix the field marked below.`;
const inlineText = (itemNoun: string): string =>
    `The last build skipped it, so its ${itemNoun} are missing from the live menu. The nodes around it are not affected. Fix the field marked below.`;

export interface QueryInvalidInput {
    /** The latest build's issues of the node (`build.vm.nodeIssues[nodeId]`). */
    buildIssues: MenuNodeIssue[];
    /**
     * `ListPreviewVm.signal`: the last answer's, kept while a newer request loads and after a
     * failed request (check N10); null without a preview (no `canEdit`, or no answer yet).
     */
    preview: QueryInvalidPreviewSignal | null;
    /** `latestRevisionId === publishedRevisionId`. */
    publishedIsLatest: boolean;
    /** The node's `data` and placement equal the loaded tree's. */
    dataUnchanged: boolean;
    placement: NodePlacement;
    /** "pages" / "entries" (the registration's `itemNoun`). */
    itemNoun: string;
}

/**
 * The form's invalid query Tag and Alert (Decision 10): while the latest build skipped the node and
 * the preview still reports a `data` issue or a query error. Without a preview, only while the
 * published revision is the latest and the node's data is unchanged, so a saved fix or a fixed
 * unpublished draft never brings it back.
 */
export const queryInvalidState = (input: QueryInvalidInput): QueryInvalidVm | null => {
    if (!input.buildIssues.some(issue => issue.code === QUERY_INVALID)) {
        return null;
    }
    const { preview } = input;
    const stillInvalid = preview
        ? preview.hasDataIssue || preview.hasQueryError
        : input.publishedIsLatest && input.dataUnchanged;
    if (!stillInvalid) {
        return null;
    }
    return {
        tag: TAG,
        alertTitle: ALERT_TITLE,
        alertText:
            input.placement === "inline" ? inlineText(input.itemNoun) : childrenText(input.itemNoun)
    };
};
