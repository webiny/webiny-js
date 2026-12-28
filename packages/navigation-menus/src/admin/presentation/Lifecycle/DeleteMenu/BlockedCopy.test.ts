import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuActionPermissions } from "~/admin/domain/MenuActionState.js";
import { BlockedCopy } from "./BlockedCopy.js";

interface ISummaryOverrides extends Partial<MenuSummary> {}

interface ICopyItemOverrides extends Partial<MenuCopyItem> {}

const ALLOWED: MenuActionPermissions = { canCreate: true, canEdit: true, canDelete: true };

const createSummary = (overrides: ISummaryOverrides = {}): MenuSummary => ({
    menuId: "main-de",
    title: "Hauptmenü",
    language: "de-DE",
    status: "draft",
    version: 1,
    savedOn: "2026-12-01T10:00:00.000Z",
    savedBy: { id: "user-1", displayName: "Jane", type: "admin" },
    modifiedBySync: false,
    groupId: "group-main",
    slug: "main",
    isRoot: false,
    rootMenuId: "main",
    copyCount: 0,
    syncMode: "manual",
    publishedRevisionId: "main-de#0001",
    changesPending: true,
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

const createItem = (overrides: ICopyItemOverrides = {}): MenuCopyItem => ({
    menuId: "main-de",
    title: "Hauptmenü",
    language: "de-DE",
    status: "published",
    syncMode: "publish",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    changesPending: false,
    flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
    syncError: null,
    ...overrides
});

describe("BlockedCopy", () => {
    it("builds a line from a summary", () => {
        const copy = BlockedCopy.fromSummary(createSummary(), {
            languageLabel: "German",
            permissions: ALLOWED
        }).toCopy();

        expect(copy).toEqual({
            menuId: "main-de",
            title: "Hauptmenü",
            slug: "main",
            languageLabel: "German",
            canDetach: true,
            detachDisabledReason: null,
            canDelete: true,
            deleteDisabledReason: null
        });
    });

    it("gives the reasons of a summary from the action rules", () => {
        const running = createSummary({
            duplicating: true,
            duplicate: { created: 1, total: 2, running: true }
        });

        const copy = BlockedCopy.fromSummary(running, {
            languageLabel: "German",
            permissions: { ...ALLOWED, canEdit: false }
        }).toCopy();

        expect(copy.canDetach).toBe(false);
        expect(copy.detachDisabledReason).toBe("You are not allowed to edit menus.");
        expect(copy.canDelete).toBe(false);
        expect(copy.deleteDisabledReason).toBe("This menu is still being duplicated.");
    });

    it("builds a line from a copy item", () => {
        const context = { languageLabel: "German", permissions: ALLOWED };

        const published = BlockedCopy.fromCopyItem(createItem(), false, "main", context).toCopy();

        expect(published).toEqual({
            menuId: "main-de",
            title: "Hauptmenü",
            slug: "main",
            languageLabel: "German",
            canDetach: true,
            detachDisabledReason: null,
            canDelete: true,
            deleteDisabledReason: null
        });
    });

    it("takes the duplicating state of a copy item from its group", () => {
        const copy = BlockedCopy.fromCopyItem(createItem(), true, "main", {
            languageLabel: "German",
            permissions: ALLOWED
        }).toCopy();
        expect(copy.canDetach).toBe(false);
        expect(copy.detachDisabledReason).toBe("This menu is still being duplicated.");
        expect(copy.canDelete).toBe(false);
        expect(copy.deleteDisabledReason).toBe("This menu is still being duplicated.");
    });

    it("names an unknown copy by its menu id and only lets it be deleted", () => {
        const allowed = BlockedCopy.unknown("ghost", ALLOWED).toCopy();
        const denied = BlockedCopy.unknown("ghost", { ...ALLOWED, canDelete: false }).toCopy();

        expect(allowed).toEqual({
            menuId: "ghost",
            title: "ghost",
            slug: "",
            languageLabel: "",
            canDetach: false,
            detachDisabledReason: null,
            canDelete: true,
            deleteDisabledReason: null
        });
        expect(denied.canDelete).toBe(false);
        expect(denied.deleteDisabledReason).toBe("You are not allowed to delete menus.");
    });
});
