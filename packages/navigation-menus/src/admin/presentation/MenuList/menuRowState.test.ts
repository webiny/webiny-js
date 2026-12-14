import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { menuStatusState } from "./menuStatusState.js";
import { menuBuildState } from "./menuBuildState.js";
import { menuGroupBuildFailures } from "./menuBuildState.js";
import { menuTranslationState } from "./menuTranslationState.js";

interface ISummaryOverrides extends Partial<MenuSummary> {}

const createSummary = (overrides: ISummaryOverrides = {}): MenuSummary => ({
    menuId: "menu-1#0001",
    title: "Main menu",
    language: "en-US",
    status: "draft",
    version: 1,
    savedOn: "2026-12-05T10:00:00.000Z",
    savedBy: { id: "user-1", displayName: "Jane", type: "admin" },
    modifiedBySync: false,
    groupId: "group-1",
    slug: "main",
    isRoot: true,
    rootMenuId: "menu-1#0001",
    copyCount: 0,
    syncMode: null,
    publishedRevisionId: null,
    changesPending: false,
    slugConflict: false,
    duplicating: false,
    duplicate: null,
    build: { building: false, builtAt: null, error: null, failedLanguages: 0, languages: 1 },
    issues: { broken: 0, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
    translation: null,
    syncError: null,
    needsAttention: false,
    ...overrides
});

const createCopy = (overrides: ISummaryOverrides = {}): MenuSummary =>
    createSummary({
        menuId: "menu-2#0001",
        title: "Hauptmenü",
        isRoot: false,
        rootMenuId: "menu-1#0001",
        language: "de-DE",
        ...overrides
    });

describe("menuStatusState", () => {
    it("returns draft, unpublished and published", () => {
        expect(menuStatusState(createSummary())).toBe("draft");
        expect(menuStatusState(createSummary({ status: "unpublished" }))).toBe("unpublished");
        expect(menuStatusState(createSummary({ status: "published" }))).toBe("published");
    });

    it("returns changesPending over published", () => {
        expect(
            menuStatusState(
                createSummary({
                    status: "draft",
                    publishedRevisionId: "menu-1#0001",
                    changesPending: true
                })
            )
        ).toBe("changesPending");
    });

    it("returns identifierInUse over changes pending", () => {
        expect(
            menuStatusState(
                createSummary({
                    status: "draft",
                    publishedRevisionId: "menu-1#0001",
                    changesPending: true,
                    slugConflict: true
                })
            )
        ).toBe("identifierInUse");
    });

    it("returns duplicating over a slug conflict", () => {
        expect(
            menuStatusState(
                createSummary({
                    duplicating: true,
                    slugConflict: true,
                    duplicate: { created: 1, total: 3, running: true }
                })
            )
        ).toBe("duplicating");
    });

    it("returns duplicating while the duplicate progress is not known", () => {
        expect(menuStatusState(createSummary({ duplicating: true, duplicate: null }))).toBe(
            "duplicating"
        );
    });

    it("returns duplicationIncomplete for a stopped duplicate", () => {
        expect(
            menuStatusState(
                createSummary({
                    duplicating: true,
                    duplicate: { created: 1, total: 3, running: false }
                })
            )
        ).toBe("duplicationIncomplete");
    });
});

describe("menuBuildState", () => {
    const failedBuild = {
        building: false,
        builtAt: null,
        error: { message: "x", at: "2026-12-05T10:00:00.000Z" },
        failedLanguages: 1,
        languages: 3
    };

    it("returns duplicating with the progress", () => {
        const summary = createSummary({
            duplicating: true,
            duplicate: { created: 1, total: 3, running: true },
            build: { ...failedBuild, building: true }
        });
        expect(menuBuildState(summary)).toEqual({ kind: "duplicating", created: 1, total: 3 });
    });

    it("returns duplicating with zero progress while the duplicate is not known", () => {
        expect(menuBuildState(createSummary({ duplicating: true, duplicate: null }))).toEqual({
            kind: "duplicating",
            created: 0,
            total: 0
        });
    });

    it("returns building over failed", () => {
        const summary = createSummary({ build: { ...failedBuild, building: true } });
        expect(menuBuildState(summary)).toEqual({ kind: "building" });
    });

    it("is per row: own error fails, sibling is built", () => {
        const builtAt = "2026-12-05T09:00:00.000Z";
        expect(menuBuildState(createCopy({ build: failedBuild }))).toEqual({ kind: "failed" });
        expect(
            menuBuildState(
                createCopy({ build: { ...failedBuild, error: null, builtAt, failedLanguages: 1 } })
            )
        ).toEqual({ kind: "built", builtAt });
    });

    it("returns notBuilt with its reason without a build", () => {
        expect(menuBuildState(createSummary())).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. Publish this menu."
        });
    });

    it("gives a draft copy in Draft mode the switch-mode reason", () => {
        expect(menuBuildState(createCopy({ syncMode: "draft" }))).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. Publish this copy, or switch it to a publishing sync mode."
        });
    });

    it("counts the flagged nodes of a copy that publishes when translated", () => {
        const translation = { nodes: 9, translated: 4, needsTranslation: 3, missingTranslation: 2 };
        expect(
            menuBuildState(createCopy({ syncMode: "publishWhenTranslated", translation }))
        ).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. This copy publishes by itself once every node is translated (5 left)."
        });
    });

    it("keys the reason on the published revision, not the status", () => {
        const summary = createSummary({ status: "draft", publishedRevisionId: "menu-1#0001" });
        expect(menuBuildState(summary)).toEqual({
            kind: "notBuilt",
            reason: "Waiting for the first build. Rebuild if this stays."
        });
    });

    it("gives an unpublished menu and a slug conflict their reasons", () => {
        expect(menuBuildState(createSummary({ status: "unpublished" }))).toEqual({
            kind: "notBuilt",
            reason: "This menu is unpublished, so the website no longer gets it."
        });
        expect(
            menuBuildState(
                createSummary({ publishedRevisionId: "menu-1#0001", slugConflict: true })
            )
        ).toEqual({
            kind: "notBuilt",
            reason: "The identifier is in use by another menu, so nothing is built. Change the identifier."
        });
    });

    it("carries no reason on a built menu", () => {
        const builtAt = "2026-12-05T09:00:00.000Z";
        const summary = createSummary({
            build: { building: false, builtAt, error: null, failedLanguages: 0, languages: 1 }
        });
        expect(menuBuildState(summary)).toEqual({ kind: "built", builtAt });
    });
});

describe("menuGroupBuildFailures", () => {
    const build = { building: false, builtAt: null, error: null, failedLanguages: 1, languages: 3 };

    it("reports on the original only", () => {
        expect(menuGroupBuildFailures(createSummary({ copyCount: 2, build }))).toEqual({
            failed: 1,
            total: 3
        });
        expect(menuGroupBuildFailures(createCopy({ build }))).toBeNull();
    });

    it("is null without failures or without copies", () => {
        expect(
            menuGroupBuildFailures(
                createSummary({ copyCount: 2, build: { ...build, failedLanguages: 0 } })
            )
        ).toBeNull();
        expect(menuGroupBuildFailures(createSummary({ copyCount: 0, build }))).toBeNull();
    });
});

describe("menuTranslationState", () => {
    it("covers duplicating, original and no copies", () => {
        expect(menuTranslationState(createCopy({ duplicating: true }))).toEqual({
            kind: "notEditableYet"
        });
        expect(menuTranslationState(createSummary({ copyCount: 1 }))).toEqual({
            kind: "original"
        });
        expect(menuTranslationState(createSummary())).toEqual({ kind: "noCopies" });
    });

    it("returns notEditableYet over broken on a duplicating copy", () => {
        const summary = createCopy({
            duplicating: true,
            issues: { broken: 2, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 }
        });
        expect(menuTranslationState(summary)).toEqual({ kind: "notEditableYet" });
    });

    it("returns broken over progress", () => {
        const summary = createCopy({
            issues: { broken: 2, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
            translation: { nodes: 10, translated: 5, needsTranslation: 3, missingTranslation: 2 }
        });
        expect(menuTranslationState(summary)).toEqual({ kind: "broken", count: 2 });
    });

    it("returns progress", () => {
        const summary = createCopy({
            translation: { nodes: 40, translated: 28, needsTranslation: 8, missingTranslation: 4 }
        });
        expect(menuTranslationState(summary)).toEqual({
            kind: "progress",
            percent: 70,
            toTranslate: 12
        });
    });

    it("rounds the percent to the nearest whole number", () => {
        expect(
            menuTranslationState(
                createCopy({
                    translation: {
                        nodes: 3,
                        translated: 2,
                        needsTranslation: 1,
                        missingTranslation: 0
                    }
                })
            )
        ).toEqual({ kind: "progress", percent: 67, toTranslate: 1 });
        expect(
            menuTranslationState(
                createCopy({
                    translation: {
                        nodes: 3,
                        translated: 1,
                        needsTranslation: 0,
                        missingTranslation: 2
                    }
                })
            )
        ).toEqual({ kind: "progress", percent: 33, toTranslate: 2 });
    });

    it("returns upToDate when nothing is left or there are no nodes", () => {
        expect(
            menuTranslationState(
                createCopy({
                    translation: {
                        nodes: 4,
                        translated: 4,
                        needsTranslation: 0,
                        missingTranslation: 0
                    }
                })
            )
        ).toEqual({ kind: "upToDate" });
        expect(
            menuTranslationState(
                createCopy({
                    translation: {
                        nodes: 0,
                        translated: 0,
                        needsTranslation: 0,
                        missingTranslation: 0
                    }
                })
            )
        ).toEqual({ kind: "upToDate" });
        expect(menuTranslationState(createCopy())).toEqual({ kind: "upToDate" });
    });
});
