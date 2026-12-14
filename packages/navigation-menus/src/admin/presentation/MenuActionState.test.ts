import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { MenuActionState } from "./MenuActionState.js";
import type { MenuActionPermissions } from "./MenuActionState.js";
import type { MenuActionSubject } from "./MenuActionState.js";

interface ISummaryOverrides extends Partial<MenuSummary> {}

const createSummary = (overrides: ISummaryOverrides = {}): MenuSummary => ({
    menuId: "menu-1",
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
    rootMenuId: "menu-1",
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

const ALLOWED: MenuActionPermissions = { canCreate: true, canEdit: true, canDelete: true };
const STILL_DUPLICATING = "This menu is still being duplicated.";
const OPEN_LATEST = "Open the latest revision to use this.";
const NOT_CREATE = "You are not allowed to create menus.";
const STOPPED = "Retry or delete this duplicate first.";
const NOT_EDIT = "You are not allowed to edit menus.";
const NOT_DELETE = "You are not allowed to delete menus.";

describe("MenuActionState.from", () => {
    it("allows Duplicate on a root and offers no Detach", () => {
        expect(MenuActionState.from(createSummary(), ALLOWED)).toEqual({
            stoppedDuplicate: false,
            duplicatingDisabledReason: null,
            canDuplicate: true,
            duplicateDisabledReason: null,
            canDetach: false,
            detachDisabledReason: null,
            canDelete: true,
            deleteDisabledReason: null,
            canRetryDuplicate: false,
            retryDisabledReason: null
        });
    });

    it("allows Detach on a copy", () => {
        const state = MenuActionState.from(createSummary({ isRoot: false }), ALLOWED);

        expect(state.canDetach).toBe(true);
        expect(state.detachDisabledReason).toBeNull();
        expect(state.canDuplicate).toBe(true);
    });

    it("explains the missing permissions", () => {
        const state = MenuActionState.from(createSummary({ isRoot: false }), {
            canCreate: false,
            canEdit: false,
            canDelete: false
        });

        expect(state.canDuplicate).toBe(false);
        expect(state.duplicateDisabledReason).toBe(NOT_CREATE);
        expect(state.canDetach).toBe(false);
        expect(state.detachDisabledReason).toBe(NOT_EDIT);
        expect(state.canDelete).toBe(false);
        expect(state.deleteDisabledReason).toBe(NOT_DELETE);
    });

    it("disables the lifecycle actions on a running duplicate, copies included", () => {
        const running = { created: 1, total: 3, running: true };
        const root = MenuActionState.from(
            createSummary({ duplicating: true, duplicate: running }),
            ALLOWED
        );
        const copy = MenuActionState.from(
            createSummary({ isRoot: false, duplicating: true, duplicate: running }),
            ALLOWED
        );

        expect(root.stoppedDuplicate).toBe(false);
        expect(root.duplicatingDisabledReason).toBe(STILL_DUPLICATING);
        expect(root.canDuplicate).toBe(false);
        expect(root.duplicateDisabledReason).toBe(STILL_DUPLICATING);
        expect(root.canRetryDuplicate).toBe(false);
        expect(copy.canDetach).toBe(false);
        expect(copy.detachDisabledReason).toBe(STILL_DUPLICATING);
        expect(root.canDelete).toBe(false);
        expect(root.deleteDisabledReason).toBe(STILL_DUPLICATING);
        expect(copy.canDelete).toBe(false);
        expect(copy.deleteDisabledReason).toBe(STILL_DUPLICATING);
    });

    it("treats a duplicate without progress as running", () => {
        const state = MenuActionState.from(createSummary({ duplicating: true }), ALLOWED);

        expect(state.stoppedDuplicate).toBe(false);
        expect(state.duplicatingDisabledReason).toBe(STILL_DUPLICATING);
    });

    it("offers Retry on a stopped duplicate with the create permission", () => {
        const stopped = createSummary({
            duplicating: true,
            duplicate: { created: 1, total: 3, running: false }
        });

        const state = MenuActionState.from(stopped, ALLOWED);

        expect(state.stoppedDuplicate).toBe(true);
        expect(state.duplicatingDisabledReason).toBeNull();
        expect(state.canRetryDuplicate).toBe(true);
        expect(state.retryDisabledReason).toBeNull();
    });

    it("disables Retry without the create permission and explains it", () => {
        const stopped = createSummary({
            duplicating: true,
            duplicate: { created: 1, total: 3, running: false }
        });

        const state = MenuActionState.from(stopped, {
            canCreate: false,
            canEdit: true,
            canDelete: true
        });

        expect(state.canRetryDuplicate).toBe(false);
        expect(state.retryDisabledReason).toBe(NOT_CREATE);
    });

    it("disables Duplicate and Detach on a stopped duplicate until it is retried or deleted", () => {
        const duplicate = { created: 1, total: 3, running: false };
        const root = MenuActionState.from(createSummary({ duplicating: true, duplicate }), ALLOWED);
        const copy = MenuActionState.from(
            createSummary({ isRoot: false, duplicating: true, duplicate }),
            ALLOWED
        );

        expect(root.canDuplicate).toBe(false);
        expect(root.duplicateDisabledReason).toBe(STOPPED);
        expect(copy.canDetach).toBe(false);
        expect(copy.detachDisabledReason).toBe(STOPPED);
        expect(copy.duplicatingDisabledReason).toBeNull();
        // Only Retry and Delete apply to a stopped duplicate.
        expect(root.canDelete).toBe(true);
        expect(copy.canDelete).toBe(true);
    });

    it("disables Detach of a copy with unsaved changes", () => {
        const copy: MenuActionSubject = {
            isRoot: false,
            duplicating: false,
            duplicate: null,
            hasUnsavedChanges: true
        };
        const dirty = MenuActionState.from(copy, ALLOWED);
        const notAllowed = MenuActionState.from(copy, {
            canCreate: true,
            canEdit: false,
            canDelete: true
        });

        expect(dirty.canDetach).toBe(false);
        expect(dirty.detachDisabledReason).toBe("Save or discard your changes first.");
        expect(notAllowed.detachDisabledReason).toBe(NOT_EDIT);
    });

    it("disables Delete with unsaved changes, after the permission and a running duplicate", () => {
        const dirty: MenuActionSubject = {
            isRoot: true,
            duplicating: false,
            duplicate: null,
            hasUnsavedChanges: true
        };
        const running: MenuActionSubject = { ...dirty, duplicating: true };

        const state = MenuActionState.from(dirty, ALLOWED);
        const notAllowed = MenuActionState.from(dirty, { ...ALLOWED, canDelete: false });
        const duplicating = MenuActionState.from(running, ALLOWED);

        expect(state.canDelete).toBe(false);
        expect(state.deleteDisabledReason).toBe("Save or discard your changes first.");
        expect(notAllowed.deleteDisabledReason).toBe(NOT_DELETE);
        expect(duplicating.deleteDisabledReason).toBe(STILL_DUPLICATING);
    });

    it("disables Duplicate with unsaved changes, after the permission and a running duplicate", () => {
        const dirty: MenuActionSubject = {
            isRoot: true,
            duplicating: false,
            duplicate: null,
            hasUnsavedChanges: true
        };
        const running: MenuActionSubject = { ...dirty, duplicating: true };

        const state = MenuActionState.from(dirty, ALLOWED);
        const notAllowed = MenuActionState.from(dirty, { ...ALLOWED, canCreate: false });
        const duplicating = MenuActionState.from(running, ALLOWED);

        expect(state.canDuplicate).toBe(false);
        expect(state.duplicateDisabledReason).toBe("Save or discard your changes first.");
        expect(notAllowed.duplicateDisabledReason).toBe(NOT_CREATE);
        expect(duplicating.duplicateDisabledReason).toBe(STILL_DUPLICATING);
    });

    it("disables Detach, Duplicate and Delete while an older revision is open", () => {
        const viewing: MenuActionSubject = {
            isRoot: false,
            duplicating: false,
            duplicate: null,
            viewingRevision: true
        };

        const state = MenuActionState.from(viewing, ALLOWED);

        expect(state.canDetach).toBe(false);
        expect(state.detachDisabledReason).toBe(OPEN_LATEST);
        expect(state.canDuplicate).toBe(false);
        expect(state.duplicateDisabledReason).toBe(OPEN_LATEST);
        expect(state.canDelete).toBe(false);
        expect(state.deleteDisabledReason).toBe(OPEN_LATEST);
    });

    it("gives the permission reason before the revision reason", () => {
        const viewing: MenuActionSubject = {
            isRoot: false,
            duplicating: false,
            duplicate: null,
            viewingRevision: true
        };

        const state = MenuActionState.from(viewing, {
            canCreate: false,
            canEdit: false,
            canDelete: false
        });

        expect(state.duplicateDisabledReason).toBe(NOT_CREATE);
        expect(state.detachDisabledReason).toBe(NOT_EDIT);
        expect(state.deleteDisabledReason).toBe(NOT_DELETE);
    });

    it("gives the revision reason before the duplicating and unsaved reasons", () => {
        const viewing: MenuActionSubject = {
            isRoot: false,
            duplicating: true,
            duplicate: null,
            hasUnsavedChanges: true,
            viewingRevision: true
        };

        const state = MenuActionState.from(viewing, ALLOWED);

        expect(state.duplicateDisabledReason).toBe(OPEN_LATEST);
        expect(state.detachDisabledReason).toBe(OPEN_LATEST);
        expect(state.deleteDisabledReason).toBe(OPEN_LATEST);
    });
});
