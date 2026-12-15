import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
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
