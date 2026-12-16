import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { QueryInvalidPreviewSignal } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { NodePlacement } from "./abstractions.js";
import type { QueryInvalidVm } from "./abstractions.js";

export interface QueryInvalidInput {
    /** The latest build's issues of the node (`build.vm.nodeIssues[nodeId]`). */
    buildIssues: MenuNodeIssue[];
    /**
     * `ListPreviewVm.signal`: the last answer's, kept while a newer request loads and after a
     * failed request; null without a preview (no `canEdit`, or no answer yet).
     */
    preview: QueryInvalidPreviewSignal | null;
    /** `latestRevisionId === publishedRevisionId`. */
    publishedIsLatest: boolean;
    /** The node's `data` and placement equal the loaded tree's. */
    dataUnchanged: boolean;
    placement: NodePlacement;
    /** "pages" / "entries" (the registration's `itemNoun`). */
    itemNoun: string;
    /** A preview can be loaded for the node (the list preview is visible; needs `canEdit`). */
    previewAvailable: boolean;
}

/**
 * The form's invalid query Tag and Alert: while the latest build skipped the node and
 * the preview still reports a `data` issue or a query error. Without a preview, only while the
 * published revision is the latest and the node's data is unchanged, so a saved fix or a fixed
 * unpublished draft never brings it back. In that unconfirmed case (a draft, or an edited node,
 * with a preview to load) a softer notice asks the user to load the preview; no query runs on its own.
 */
export class QueryInvalidState {
    private static readonly QUERY_INVALID = "queryInvalid";
    private static readonly TAG = "Rule invalid";
    private static readonly ALERT_TITLE = "This rule is no longer valid";
    private static readonly UNCONFIRMED_TAG = "Check rule";
    private static readonly UNCONFIRMED_ALERT_TITLE = "This rule may no longer be valid";
    private static readonly UNCONFIRMED_ALERT_TEXT =
        "The last build skipped this node because its rule stopped working. Your changes may have fixed it.";

    public static of(input: QueryInvalidInput): QueryInvalidVm | null {
        if (!input.buildIssues.some(issue => issue.code === QueryInvalidState.QUERY_INVALID)) {
            return null;
        }
        const { preview } = input;
        if (!preview && !(input.publishedIsLatest && input.dataUnchanged)) {
            if (!input.previewAvailable) {
                return null;
            }
            return {
                confirmed: false,
                tag: QueryInvalidState.UNCONFIRMED_TAG,
                alertTitle: QueryInvalidState.UNCONFIRMED_ALERT_TITLE,
                alertText: QueryInvalidState.UNCONFIRMED_ALERT_TEXT
            };
        }
        const stillInvalid = preview ? preview.hasDataIssue || preview.hasQueryError : true;
        if (!stillInvalid) {
            return null;
        }
        let alertText: string;
        if (input.placement === "inline") {
            alertText = QueryInvalidState.inlineText(input.itemNoun);
        } else {
            alertText = QueryInvalidState.childrenText(input.itemNoun);
        }
        return {
            confirmed: true,
            tag: QueryInvalidState.TAG,
            alertTitle: QueryInvalidState.ALERT_TITLE,
            alertText
        };
    }

    private static childrenText(itemNoun: string): string {
        return `The last build skipped it, so the live menu shows none of its ${itemNoun}. The whole node is hidden on the website until you fix the field marked below.`;
    }

    private static inlineText(itemNoun: string): string {
        return `The last build skipped it, so its ${itemNoun} are missing from the live menu. The nodes around it are not affected. Fix the field marked below.`;
    }
}
