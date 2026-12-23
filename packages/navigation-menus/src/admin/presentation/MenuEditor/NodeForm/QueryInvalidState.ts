import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { QueryInvalidPreviewSignal } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { NodePlacement } from "./abstractions.js";
import type { QueryInvalidVm } from "./abstractions.js";

export interface QueryInvalidInput {
    buildIssues: MenuNodeIssue[];
    preview: QueryInvalidPreviewSignal | null;
    publishedIsLatest: boolean;
    dataUnchanged: boolean;
    placement: NodePlacement;
    itemNoun: string;
    previewAvailable: boolean;
}

/*
 * Without a preview, the last build's skip counts only while the published revision is the latest
 * and the data is unchanged, so a fix never brings the alert back.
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
