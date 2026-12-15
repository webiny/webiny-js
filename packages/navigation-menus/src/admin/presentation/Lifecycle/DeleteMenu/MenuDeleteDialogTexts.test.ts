import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";
import type { MenuDeleteBlockedState } from "./abstractions.js";
import type { MenuDeleteConfirmState } from "./abstractions.js";
import { MenuDeleteDialogTexts } from "./MenuDeleteDialogTexts.js";

const copy = (menuId: string): MenuDeleteBlockedCopy => ({
    menuId,
    title: "Hauptmenü",
    slug: "main",
    languageLabel: "German",
    canDetach: true,
    detachDisabledReason: null,
    canDelete: true,
    deleteDisabledReason: null
});

const blocked = (overrides: Partial<MenuDeleteBlockedState> = {}): MenuDeleteBlockedState => ({
    kind: "blocked",
    menuId: "main",
    title: "Main menu",
    copies: [copy("main-de"), copy("main-fr")],
    canDeleteMenu: false,
    ...overrides
});

const confirm = (overrides: Partial<MenuDeleteConfirmState> = {}): MenuDeleteConfirmState => ({
    kind: "confirm",
    menuId: "main",
    title: "Main menu",
    slug: "main",
    languageLabel: null,
    returnTo: null,
    deleting: false,
    error: null,
    ...overrides
});

describe("MenuDeleteDialogTexts", () => {
    it("titles the confirm of an original and of a copy", () => {
        const original = MenuDeleteDialogTexts.from(confirm());
        expect(original.toVm()).toEqual({ title: "Delete Main menu?", text: null, hint: null });
        const german = MenuDeleteDialogTexts.from(confirm({ languageLabel: "German" }));
        expect(german.toVm().title).toBe("Delete Main menu (German)?");
    });

    it("counts the copies of a blocked original", () => {
        const texts = MenuDeleteDialogTexts.from(blocked());
        expect(texts.toVm()).toEqual({
            title: "Main menu can't be deleted yet",
            text: "Main menu is the original of 2 language copies. Delete each copy, or detach it to keep it as its own menu. Then delete Main menu.",
            hint: "Delete stays off until no copies are left."
        });
    });

    it("names one copy in the singular", () => {
        const single = blocked({ copies: [copy("main-de")] });
        const texts = MenuDeleteDialogTexts.from(single);
        expect(texts.toVm().text).toBe(
            "Main menu is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete Main menu."
        );
    });

    it("drops the hint once no copy is left", () => {
        const empty = blocked({ copies: [], canDeleteMenu: true });
        const texts = MenuDeleteDialogTexts.from(empty);
        expect(texts.toVm()).toEqual({
            title: "Main menu has no copies left",
            text: "Every language copy is deleted or detached. You can delete Main menu now.",
            hint: null
        });
    });
});
