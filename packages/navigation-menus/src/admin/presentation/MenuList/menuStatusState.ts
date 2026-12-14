import type { MenuSummary } from "~/admin/domain/MenuSummary.js";

export type MenuStatusKind =
    | "duplicationIncomplete"
    | "duplicating"
    | "identifierInUse"
    | "changesPending"
    | "published"
    | "unpublished"
    | "draft";

export const menuStatusState = (summary: MenuSummary): MenuStatusKind => {
    if (summary.duplicating) {
        if (summary.duplicate && !summary.duplicate.running) {
            return "duplicationIncomplete";
        }
        return "duplicating";
    }
    if (summary.slugConflict) {
        return "identifierInUse";
    }
    if (summary.changesPending) {
        return "changesPending";
    }
    if (summary.status === "published") {
        return "published";
    }
    if (summary.status === "unpublished") {
        return "unpublished";
    }
    return "draft";
};
