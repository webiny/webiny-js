import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { MenuStatusState } from "./MenuStatusState.js";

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
