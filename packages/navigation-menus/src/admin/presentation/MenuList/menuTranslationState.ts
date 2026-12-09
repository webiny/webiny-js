import type { MenuSummary } from "~/admin/domain/MenuSummary.js";

export interface MenuTranslationNotEditableYet {
    kind: "notEditableYet";
}

export interface MenuTranslationOriginal {
    kind: "original";
}

export interface MenuTranslationNoCopies {
    kind: "noCopies";
}

export interface MenuTranslationBroken {
    kind: "broken";
    count: number;
}

export interface MenuTranslationProgress {
    kind: "progress";
    percent: number;
    toTranslate: number;
}

export interface MenuTranslationUpToDate {
    kind: "upToDate";
}

export type MenuTranslationState =
    | MenuTranslationNotEditableYet
    | MenuTranslationOriginal
    | MenuTranslationNoCopies
    | MenuTranslationBroken
    | MenuTranslationProgress
    | MenuTranslationUpToDate;

export const menuTranslationState = (summary: MenuSummary): MenuTranslationState => {
    if (summary.duplicating) {
        return { kind: "notEditableYet" };
    }
    if (summary.isRoot) {
        return summary.copyCount > 0 ? { kind: "original" } : { kind: "noCopies" };
    }
    if (summary.issues.broken > 0) {
        return { kind: "broken", count: summary.issues.broken };
    }
    const translation = summary.translation;
    if (!translation || translation.nodes <= 0) {
        return { kind: "upToDate" };
    }
    const toTranslate = translation.needsTranslation + translation.missingTranslation;
    if (toTranslate <= 0) {
        return { kind: "upToDate" };
    }
    return {
        kind: "progress",
        percent: Math.round((translation.translated / translation.nodes) * 100),
        toTranslate
    };
};
