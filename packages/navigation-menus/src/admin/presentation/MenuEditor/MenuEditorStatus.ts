import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { EditorStatus } from "./abstractions.js";

export class MenuEditorStatus {
    static ofMenu(token: MenuEditToken, latestStatus: string): EditorStatus {
        if (token.publishedRevisionId === null) {
            return latestStatus === "unpublished" ? "unpublished" : "draft";
        }
        if (token.publishedRevisionId === token.latestRevisionId) {
            return "published";
        }
        return "changesPending";
    }

    static ofRevision(status: string): EditorStatus {
        if (status === "published" || status === "unpublished") {
            return status;
        }
        return "draft";
    }
}
