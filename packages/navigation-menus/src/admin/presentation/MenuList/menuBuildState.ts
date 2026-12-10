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

export type MenuBuildState =
    | MenuBuildDuplicating
    | MenuBuildBuilding
    | MenuBuildFailed
    | MenuBuildBuilt
    | MenuBuildNotBuilt;

export const menuBuildState = (summary: MenuSummary): MenuBuildState => {
    if (summary.duplicating) {
        return {
            kind: "duplicating",
            created: summary.duplicate?.created ?? 0,
            total: summary.duplicate?.total ?? 0
        };
    }
    if (summary.build.building) {
        return { kind: "building" };
    }
    if (summary.build.error) {
        return { kind: "failed" };
    }
    if (summary.build.builtAt) {
        return { kind: "built", builtAt: summary.build.builtAt };
    }
    const translation = summary.translation;
    const reason = NotBuiltReason.from({
        hasPublished: summary.publishedRevisionId !== null,
        status: summary.status,
        isCopy: !summary.isRoot,
        syncMode: summary.syncMode,
        flagged: (translation?.needsTranslation ?? 0) + (translation?.missingTranslation ?? 0),
        duplicating: summary.duplicating,
        slugConflict: summary.slugConflict,
        stopped: false
    });
    return { kind: "notBuilt", reason: reason.toString() };
};

export interface MenuGroupBuildFailures {
    failed: number;
    total: number;
}

/** Originals only (root with copies and failedLanguages > 0), else null: the group summary is not repeated on every row (designer answer 7). */
export const menuGroupBuildFailures = (summary: MenuSummary): MenuGroupBuildFailures | null => {
    if (!summary.isRoot || summary.copyCount === 0 || summary.build.failedLanguages <= 0) {
        return null;
    }
    return { failed: summary.build.failedLanguages, total: summary.build.languages };
};
