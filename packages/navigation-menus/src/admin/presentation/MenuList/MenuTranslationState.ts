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

export type MenuTranslationStateValue =
    | MenuTranslationNotEditableYet
    | MenuTranslationOriginal
    | MenuTranslationNoCopies
    | MenuTranslationBroken
    | MenuTranslationProgress
    | MenuTranslationUpToDate;

/** The translation column of a menu list row. */
export class MenuTranslationState {
    private constructor(private readonly summary: MenuSummary) {}

    static from(summary: MenuSummary): MenuTranslationState {
        return new MenuTranslationState(summary);
    }

    get value(): MenuTranslationStateValue {
        if (this.summary.duplicating) {
            return { kind: "notEditableYet" };
        }
        if (this.summary.isRoot) {
            return this.summary.copyCount > 0 ? { kind: "original" } : { kind: "noCopies" };
        }
        if (this.summary.issues.broken > 0) {
            return { kind: "broken", count: this.summary.issues.broken };
        }
        const translation = this.summary.translation;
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
    }
}
