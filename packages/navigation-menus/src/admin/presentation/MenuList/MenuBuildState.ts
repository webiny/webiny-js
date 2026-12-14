import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { NotBuiltReason } from "../NotBuiltReason.js";

export interface MenuBuildDuplicating {
    kind: "duplicating";
    created: number;
    total: number;
}

export interface MenuBuildBuilding {
    kind: "building";
}

export interface MenuBuildFailed {
    kind: "failed";
}

export interface MenuBuildBuilt {
    kind: "built";
    builtAt: string;
}

export interface MenuBuildNotBuilt {
    kind: "notBuilt";
    /** Why nothing was built; the summary has no `outdated`, so a stopped build is not named here. */
    reason: string | null;
}

export type MenuBuildStateValue =
    | MenuBuildDuplicating
    | MenuBuildBuilding
    | MenuBuildFailed
    | MenuBuildBuilt
    | MenuBuildNotBuilt;

export interface MenuGroupBuildFailures {
    failed: number;
    total: number;
}

/** The build column of a menu list row, and the failures of its group's build. */
export class MenuBuildState {
    private constructor(private readonly summary: MenuSummary) {}

    static from(summary: MenuSummary): MenuBuildState {
        return new MenuBuildState(summary);
    }

    get value(): MenuBuildStateValue {
        if (this.summary.duplicating) {
            return {
                kind: "duplicating",
                created: this.summary.duplicate?.created ?? 0,
                total: this.summary.duplicate?.total ?? 0
            };
        }
        if (this.summary.build.building) {
            return { kind: "building" };
        }
        if (this.summary.build.error) {
            return { kind: "failed" };
        }
        if (this.summary.build.builtAt) {
            return { kind: "built", builtAt: this.summary.build.builtAt };
        }
        const flagged = NotBuiltReason.flagged(this.summary.translation);
        const reason = NotBuiltReason.from({
            hasPublished: this.summary.publishedRevisionId !== null,
            status: this.summary.status,
            isCopy: !this.summary.isRoot,
            syncMode: this.summary.syncMode,
            flagged,
            duplicating: this.summary.duplicating,
            slugConflict: this.summary.slugConflict,
            stopped: false
        });
        return { kind: "notBuilt", reason: reason.toString() };
    }

    /** Originals only (root with copies and failedLanguages > 0), else null: the group summary is not repeated on every row. */
    get groupFailures(): MenuGroupBuildFailures | null {
        if (
            !this.summary.isRoot ||
            this.summary.copyCount === 0 ||
            this.summary.build.failedLanguages <= 0
        ) {
            return null;
        }
        return { failed: this.summary.build.failedLanguages, total: this.summary.build.languages };
    }
}
