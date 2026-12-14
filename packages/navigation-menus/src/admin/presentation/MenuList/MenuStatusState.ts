import type { MenuSummary } from "~/admin/domain/MenuSummary.js";

export type MenuStatusKind =
    | "duplicationIncomplete"
    | "duplicating"
    | "identifierInUse"
    | "changesPending"
    | "published"
    | "unpublished"
    | "draft";

/** The status column of a menu list row. */
export class MenuStatusState {
    private constructor(private readonly summary: MenuSummary) {}

    static from(summary: MenuSummary): MenuStatusState {
        return new MenuStatusState(summary);
    }

    get kind(): MenuStatusKind {
        if (this.summary.duplicating) {
            if (this.summary.duplicate && !this.summary.duplicate.running) {
                return "duplicationIncomplete";
            }
            return "duplicating";
        }
        if (this.summary.slugConflict) {
            return "identifierInUse";
        }
        if (this.summary.changesPending) {
            return "changesPending";
        }
        if (this.summary.status === "published") {
            return "published";
        }
        if (this.summary.status === "unpublished") {
            return "unpublished";
        }
        return "draft";
    }
}
