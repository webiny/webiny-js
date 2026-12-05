import { describe, it, expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { menuStatusState } from "./menuStatusState.js";
import { menuBuildState, menuGroupBuildFailures } from "./menuBuildState.js";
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
    rootMenuId: null,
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
    createSummary({ isRoot: false, rootMenuId: "menu-1#0001", language: "de-DE", ...overrides });

describe("menuStatusState", () => {
    it("returns draft, unpublished and published", () => {
        expect(menuStatusState(createSummary())).toBe("draft");
        expect(menuStatusState(createSummary({ status: "unpublished" }))).toBe("unpublished");
        expect(menuStatusState(createSummary({ status: "published" }))).toBe("published");
    });

    it("returns changesPending over published", () => {
        expect(menuStatusState(createSummary({ status: "published", changesPending: true }))).toBe(
            "changesPending"
        );
    });

    it("returns identifierInUse over changes pending", () => {
        expect(
            menuStatusState(
                createSummary({ status: "published", changesPending: true, slugConflict: true })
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

    it("returns notBuilt without a build", () => {
        expect(menuBuildState(createSummary())).toEqual({ kind: "notBuilt" });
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
