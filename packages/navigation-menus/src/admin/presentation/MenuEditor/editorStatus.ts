import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { EditorStatus } from "./abstractions.js";

/** The toolbar status of the latest view (Decision 5). */
export const editorStatus = (token: MenuEditToken, latestStatus: string): EditorStatus => {
    if (token.publishedRevisionId === null) {
        return latestStatus === "unpublished" ? "unpublished" : "draft";
    }
    if (token.publishedRevisionId === token.latestRevisionId) {
        return "published";
    }
    return "changesPending";
};

/** A viewed older revision shows its own status (Decision 11). */
export const revisionStatus = (status: string): EditorStatus => {
    if (status === "published" || status === "unpublished") {
        return status;
    }
    return "draft";
};
