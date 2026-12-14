import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { MenuStatusState } from "./MenuStatusState.js";
import { MenuBuildState } from "./MenuBuildState.js";
import { MenuTranslationState } from "./MenuTranslationState.js";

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

describe("MenuStatusState", () => {
    it("returns draft, unpublished and published", () => {
        expect(MenuStatusState.from(createSummary()).kind).toBe("draft");
        expect(MenuStatusState.from(createSummary({ status: "unpublished" })).kind).toBe(
            "unpublished"
        );
        expect(MenuStatusState.from(createSummary({ status: "published" })).kind).toBe("published");
    });

    it("returns changesPending over published", () => {
        expect(
            MenuStatusState.from(
                createSummary({
                    status: "draft",
                    publishedRevisionId: "menu-1#0001",
                    changesPending: true
                })
            ).kind
        ).toBe("changesPending");
    });

    it("returns identifierInUse over changes pending", () => {
        expect(
            MenuStatusState.from(
                createSummary({
                    status: "draft",
                    publishedRevisionId: "menu-1#0001",
                    changesPending: true,
                    slugConflict: true
                })
            ).kind
        ).toBe("identifierInUse");
    });

    it("returns duplicating over a slug conflict", () => {
        expect(
            MenuStatusState.from(
                createSummary({
                    duplicating: true,
                    slugConflict: true,
                    duplicate: { created: 1, total: 3, running: true }
                })
            ).kind
        ).toBe("duplicating");
    });

    it("returns duplicating while the duplicate progress is not known", () => {
        expect(
            MenuStatusState.from(createSummary({ duplicating: true, duplicate: null })).kind
        ).toBe("duplicating");
    });

    it("returns duplicationIncomplete for a stopped duplicate", () => {
        expect(
            MenuStatusState.from(
                createSummary({
                    duplicating: true,
                    duplicate: { created: 1, total: 3, running: false }
                })
            ).kind
        ).toBe("duplicationIncomplete");
    });
});

describe("MenuBuildState.value", () => {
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
        expect(MenuBuildState.from(summary).value).toEqual({
            kind: "duplicating",
            created: 1,
            total: 3
        });
    });

    it("returns duplicating with zero progress while the duplicate is not known", () => {
        expect(
            MenuBuildState.from(createSummary({ duplicating: true, duplicate: null })).value
        ).toEqual({
            kind: "duplicating",
            created: 0,
            total: 0
        });
    });

    it("returns building over failed", () => {
        const summary = createSummary({ build: { ...failedBuild, building: true } });
        expect(MenuBuildState.from(summary).value).toEqual({ kind: "building" });
    });

    it("is per row: own error fails, sibling is built", () => {
        const builtAt = "2026-12-05T09:00:00.000Z";
        expect(MenuBuildState.from(createCopy({ build: failedBuild })).value).toEqual({
            kind: "failed"
        });
        expect(
            MenuBuildState.from(
                createCopy({ build: { ...failedBuild, error: null, builtAt, failedLanguages: 1 } })
            ).value
        ).toEqual({ kind: "built", builtAt });
    });

    it("returns notBuilt with its reason without a build", () => {
        expect(MenuBuildState.from(createSummary()).value).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. Publish this menu."
        });
    });

    it("gives a draft copy in Draft mode the switch-mode reason", () => {
        expect(MenuBuildState.from(createCopy({ syncMode: "draft" })).value).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. Publish this copy, or switch it to a publishing sync mode."
        });
    });

    it("counts the flagged nodes of a copy that publishes when translated", () => {
        const translation = { nodes: 9, translated: 4, needsTranslation: 3, missingTranslation: 2 };
        expect(
            MenuBuildState.from(createCopy({ syncMode: "publishWhenTranslated", translation }))
                .value
        ).toEqual({
            kind: "notBuilt",
            reason: "Only published menus are built. This copy publishes by itself once every node is translated (5 left)."
        });
    });

    it("keys the reason on the published revision, not the status", () => {
        const summary = createSummary({ status: "draft", publishedRevisionId: "menu-1#0001" });
        expect(MenuBuildState.from(summary).value).toEqual({
            kind: "notBuilt",
            reason: "Waiting for the first build. Rebuild if this stays."
        });
    });

    it("gives an unpublished menu and a slug conflict their reasons", () => {
        expect(MenuBuildState.from(createSummary({ status: "unpublished" })).value).toEqual({
            kind: "notBuilt",
            reason: "This menu is unpublished, so the website no longer gets it."
        });
        expect(
            MenuBuildState.from(
                createSummary({ publishedRevisionId: "menu-1#0001", slugConflict: true })
            ).value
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
        expect(MenuBuildState.from(summary).value).toEqual({ kind: "built", builtAt });
    });
});

describe("MenuBuildState.groupFailures", () => {
    const build = { building: false, builtAt: null, error: null, failedLanguages: 1, languages: 3 };

    it("reports on the original only", () => {
        expect(MenuBuildState.from(createSummary({ copyCount: 2, build })).groupFailures).toEqual({
            failed: 1,
            total: 3
        });
        expect(MenuBuildState.from(createCopy({ build })).groupFailures).toBeNull();
    });

    it("is null without failures or without copies", () => {
        expect(
            MenuBuildState.from(
                createSummary({ copyCount: 2, build: { ...build, failedLanguages: 0 } })
            ).groupFailures
        ).toBeNull();
        expect(
            MenuBuildState.from(createSummary({ copyCount: 0, build })).groupFailures
        ).toBeNull();
    });
});

describe("MenuTranslationState", () => {
    it("covers duplicating, original and no copies", () => {
        expect(MenuTranslationState.from(createCopy({ duplicating: true })).value).toEqual({
            kind: "notEditableYet"
        });
        expect(MenuTranslationState.from(createSummary({ copyCount: 1 })).value).toEqual({
            kind: "original"
        });
        expect(MenuTranslationState.from(createSummary()).value).toEqual({ kind: "noCopies" });
    });

    it("returns notEditableYet over broken on a duplicating copy", () => {
        const summary = createCopy({
            duplicating: true,
            issues: { broken: 2, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 }
        });
        expect(MenuTranslationState.from(summary).value).toEqual({ kind: "notEditableYet" });
    });

    it("returns broken over progress", () => {
        const summary = createCopy({
            issues: { broken: 2, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
            translation: { nodes: 10, translated: 5, needsTranslation: 3, missingTranslation: 2 }
        });
        expect(MenuTranslationState.from(summary).value).toEqual({ kind: "broken", count: 2 });
    });

    it("returns progress", () => {
        const summary = createCopy({
            translation: { nodes: 40, translated: 28, needsTranslation: 8, missingTranslation: 4 }
        });
        expect(MenuTranslationState.from(summary).value).toEqual({
            kind: "progress",
            percent: 70,
            toTranslate: 12
        });
    });

    it("rounds the percent to the nearest whole number", () => {
        expect(
            MenuTranslationState.from(
                createCopy({
                    translation: {
                        nodes: 3,
                        translated: 2,
                        needsTranslation: 1,
                        missingTranslation: 0
                    }
                })
            ).value
        ).toEqual({ kind: "progress", percent: 67, toTranslate: 1 });
        expect(
            MenuTranslationState.from(
                createCopy({
                    translation: {
                        nodes: 3,
                        translated: 1,
                        needsTranslation: 0,
                        missingTranslation: 2
                    }
                })
            ).value
        ).toEqual({ kind: "progress", percent: 33, toTranslate: 2 });
    });

    it("returns upToDate when nothing is left or there are no nodes", () => {
        expect(
            MenuTranslationState.from(
                createCopy({
                    translation: {
                        nodes: 4,
                        translated: 4,
                        needsTranslation: 0,
                        missingTranslation: 0
                    }
                })
            ).value
        ).toEqual({ kind: "upToDate" });
        expect(
            MenuTranslationState.from(
                createCopy({
                    translation: {
                        nodes: 0,
                        translated: 0,
                        needsTranslation: 0,
                        missingTranslation: 0
                    }
                })
            ).value
        ).toEqual({ kind: "upToDate" });
        expect(MenuTranslationState.from(createCopy()).value).toEqual({ kind: "upToDate" });
    });
});
