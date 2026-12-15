import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { MenuBuildState } from "./MenuBuildState.js";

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
