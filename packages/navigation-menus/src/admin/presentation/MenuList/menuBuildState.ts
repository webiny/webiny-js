import type { MenuSummary } from "~/admin/domain/MenuSummary.js";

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
    return { kind: "notBuilt" };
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
