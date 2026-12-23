import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import type { DeletedMenu } from "./DeletedMenu.js";
import { DeleteMenuPresenter as Abstraction } from "./abstractions.js";
import type { DeleteMenuOpenInput } from "./abstractions.js";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";
import { DeleteMenuPresenter } from "./DeleteMenuPresenter.js";

interface ISetupOptions {
    canDelete?: boolean;
}

const blockedCopy = (
    menuId: string,
    title: string,
    languageLabel: string
): MenuDeleteBlockedCopy => ({
    menuId,
    title,
    slug: "main",
    languageLabel,
    canDetach: true,
    detachDisabledReason: null,
    canDelete: true,
    deleteDisabledReason: null
});

const FRENCH = blockedCopy("main-fr", "Menu principal", "French");
const GERMAN = blockedCopy("main-de", "Hauptmenü", "German");

const setup = (options: ISetupOptions = {}) => {
    const deleteMenu: Mock = vi.fn(async () => Result.ok(undefined));
    const container = new Container();
    container.registerInstance(DeleteMenuUseCase, {
        execute: deleteMenu
    } as unknown as DeleteMenuUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canCreate: vi.fn(() => true),
        canEdit: vi.fn(() => true),
        canDelete: vi.fn(() => options.canDelete ?? true),
        canPublish: vi.fn(() => true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.register(DeleteMenuPresenter);
    const presenter = container.resolve(Abstraction);
    const onDeleted = vi.fn();
    const open = (overrides: Partial<DeleteMenuOpenInput> = {}): void => {
        presenter.open({
            menuId: "main",
            title: "Main menu",
            slug: "main",
            languageLabel: null,
            copies: [],
            onDeleted,
            ...overrides
        });
    };
    const blocked = () => {
        const dialog = presenter.vm.dialog;
        if (dialog?.kind !== "blocked") {
            throw new Error("The blocked dialog is not open.");
        }
        return dialog;
    };
    return { presenter, deleteMenu, onDeleted, open, blocked };
};

describe("DeleteMenuPresenter", () => {
    describe("open", () => {
        it("opens the confirm without copies", () => {
            const { presenter, open } = setup();
            expect(presenter.vm.dialog).toBeNull();

            open();

            expect(presenter.vm.dialog).toEqual({
                kind: "confirm",
                menuId: "main",
                title: "Main menu",
                slug: "main",
                languageLabel: null,
                returnTo: null,
                deleting: false,
                error: null
            });
        });

        it("names the language of a copy", () => {
            const { presenter, open } = setup();

            open({ menuId: "main-de", title: "Hauptmenü", languageLabel: "German" });

            expect(presenter.vm.dialog).toMatchObject({
                kind: "confirm",
                menuId: "main-de",
                title: "Hauptmenü",
                languageLabel: "German"
            });
        });

        it("opens the blocked dialog with the copies sorted by language, without a request", async () => {
            const { presenter, open, deleteMenu } = setup();

            open({ copies: [GERMAN, FRENCH] });

            expect(presenter.vm.dialog).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                canDeleteMenu: false,
                copies: [FRENCH, GERMAN]
            });
            await presenter.confirmDelete();
            expect(deleteMenu).not.toHaveBeenCalled();
        });
    });

    describe("confirm", () => {
        it("deletes, closes and tells the host", async () => {
            const { presenter, open, deleteMenu, onDeleted } = setup();
            open();

            await presenter.confirmDelete();

            expect(deleteMenu).toHaveBeenCalledWith("main");
            expect(presenter.vm.dialog).toBeNull();
            expect(onDeleted).toHaveBeenCalledTimes(1);
            const deleted: DeletedMenu = onDeleted.mock.calls[0][0];
            expect(deleted.menuId).toBe("main");
            expect(deleted.text()).toBe("Main menu deleted.");
        });

        it("ignores a close while deleting", async () => {
            const { presenter, open } = setup();
            open();

            const pending = presenter.confirmDelete();
            presenter.closeDeleteDialog();

            expect(presenter.vm.dialog).toMatchObject({ kind: "confirm", deleting: true });
            await pending;
        });

        it("keeps the dialog open with the error on a failure", async () => {
            const { presenter, open, deleteMenu, onDeleted } = setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );
            open();

            await presenter.confirmDelete();

            expect(presenter.vm.dialog).toMatchObject({
                kind: "confirm",
                deleting: false,
                error: "Network down."
            });
            expect(onDeleted).not.toHaveBeenCalled();
            presenter.closeDeleteDialog();
            expect(presenter.vm.dialog).toBeNull();
        });

        it("switches to the blocked dialog with the server's copy ids", async () => {
            const { presenter, open, deleteMenu, onDeleted } = setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new NavigationMenuHasCopiesError("main", ["copy-new"]))
            );
            open();

            await presenter.confirmDelete();

            expect(presenter.vm.dialog).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                canDeleteMenu: false,
                copies: [
                    {
                        menuId: "copy-new",
                        title: "copy-new",
                        slug: "",
                        languageLabel: "",
                        canDetach: false,
                        detachDisabledReason: null,
                        canDelete: true,
                        deleteDisabledReason: null
                    }
                ]
            });
            expect(onDeleted).not.toHaveBeenCalled();
        });

        it("disables an unknown copy's delete without the permission", async () => {
            const { open, deleteMenu, presenter, blocked } = setup({ canDelete: false });
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new NavigationMenuHasCopiesError("main", ["ghost"]))
            );
            open();

            await presenter.confirmDelete();

            expect(blocked().copies[0].canDelete).toBe(false);
            expect(blocked().copies[0].deleteDisabledReason).toBe(
                "You are not allowed to delete menus."
            );
        });

        it("ignores a delete that answers after dispose or another open", async () => {
            const { presenter, open, onDeleted } = setup();
            open();

            const pending = presenter.confirmDelete();
            presenter.dispose();
            await pending;

            expect(presenter.vm.dialog).toBeNull();
            expect(onDeleted).not.toHaveBeenCalled();

            open();
            const reopened = presenter.confirmDelete();
            open({ menuId: "footer", title: "Footer", slug: "footer" });
            await reopened;

            expect(presenter.vm.dialog).toMatchObject({ kind: "confirm", menuId: "footer" });
            expect(onDeleted).not.toHaveBeenCalled();
        });

        it("uses the given lines for known server copies and an id line for the rest", async () => {
            const { presenter, open, deleteMenu, blocked } = setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new NavigationMenuHasCopiesError("main", ["main-de", "ghost"]))
            );
            open({ copies: [GERMAN] });
            presenter.copyDetached("main-de");
            presenter.requestRootDelete();

            await presenter.confirmDelete();

            expect(blocked().copies.map(copy => copy.menuId)).toEqual(["ghost", "main-de"]);
            expect(blocked().copies[1]).toEqual(GERMAN);
            expect(blocked().copies[0].title).toBe("ghost");
        });

        it("lets the host resolve the server's copies", async () => {
            const { presenter, open, deleteMenu, blocked } = setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new NavigationMenuHasCopiesError("main", ["main-de", "main-fr"]))
            );
            const resolveCopies = vi.fn(() => [GERMAN, FRENCH]);
            open({ resolveCopies });

            await presenter.confirmDelete();

            expect(resolveCopies).toHaveBeenCalledWith(["main-de", "main-fr"]);
            expect(blocked().copies).toEqual([FRENCH, GERMAN]);
        });
    });

    describe("blocked dialog", () => {
        it("confirms a copy delete with the language and returns without the copy", async () => {
            const { presenter, open, blocked, deleteMenu, onDeleted } = setup();
            open({ copies: [FRENCH, GERMAN] });

            presenter.requestCopyDelete("main-de");

            expect(presenter.vm.dialog).toMatchObject({
                kind: "confirm",
                menuId: "main-de",
                title: "Hauptmenü",
                slug: "main",
                languageLabel: "German"
            });
            await presenter.confirmDelete();

            expect(deleteMenu).toHaveBeenCalledWith("main-de");
            expect(onDeleted).toHaveBeenCalledTimes(1);
            const deleted: DeletedMenu = onDeleted.mock.calls[0][0];
            expect(deleted.menuId).toBe("main-de");
            expect(deleted.title).toBe("Hauptmenü");
            expect(deleted.languageName).toBe("German");
            expect(deleted.text()).toBe("Hauptmenü (German) deleted.");
            expect(blocked()).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                canDeleteMenu: false,
                copies: [FRENCH]
            });
        });

        it("returns to the blocked dialog with the copy on cancel", () => {
            const { presenter, open, blocked } = setup();
            open({ copies: [FRENCH, GERMAN] });
            presenter.requestCopyDelete("main-de");

            presenter.closeDeleteDialog();

            expect(blocked().copies).toEqual([FRENCH, GERMAN]);
            presenter.closeDeleteDialog();
            expect(presenter.vm.dialog).toBeNull();
        });

        it("keeps the failed copy delete in the confirm", async () => {
            const { presenter, open, blocked, deleteMenu } = setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );
            open({ copies: [FRENCH, GERMAN] });
            presenter.requestCopyDelete("main-de");

            await presenter.confirmDelete();

            expect(presenter.vm.dialog).toMatchObject({
                kind: "confirm",
                error: "Network down."
            });
            presenter.closeDeleteDialog();
            expect(blocked().copies).toEqual([FRENCH, GERMAN]);
        });

        it("ignores a copy delete outside the blocked dialog or of a disabled copy", () => {
            const { presenter, open, blocked } = setup();
            presenter.requestCopyDelete("main-de");
            expect(presenter.vm.dialog).toBeNull();

            const disabled = { ...GERMAN, canDelete: false, deleteDisabledReason: "No." };
            open({ copies: [disabled] });
            presenter.requestCopyDelete("main-de");

            expect(blocked().copies).toEqual([disabled]);
        });

        it("does not open the original's confirm while copies are left", () => {
            const { presenter, open } = setup();
            open({ copies: [FRENCH, GERMAN] });

            presenter.requestRootDelete();

            expect(presenter.vm.dialog?.kind).toBe("blocked");
        });

        it("enables Delete menu once the last copy is gone and confirms the original", async () => {
            const { presenter, open, blocked, deleteMenu } = setup();
            open({ copies: [FRENCH, GERMAN] });
            presenter.copyDetached("main-de");
            presenter.requestCopyDelete("main-fr");
            await presenter.confirmDelete();

            expect(blocked()).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                canDeleteMenu: true,
                copies: []
            });
            presenter.requestRootDelete();
            expect(presenter.vm.dialog).toEqual({
                kind: "confirm",
                menuId: "main",
                title: "Main menu",
                slug: "main",
                languageLabel: null,
                returnTo: null,
                deleting: false,
                error: null
            });
            await presenter.confirmDelete();

            expect(deleteMenu).toHaveBeenLastCalledWith("main");
            expect(presenter.vm.dialog).toBeNull();
        });

        it("ignores a detach without a blocked dialog", () => {
            const { presenter, open } = setup();
            presenter.copyDetached("main-de");
            expect(presenter.vm.dialog).toBeNull();

            open();
            presenter.copyDetached("main-de");
            expect(presenter.vm.dialog?.kind).toBe("confirm");
        });
    });

    it("closes on dispose", () => {
        const { presenter, open } = setup();
        open({ copies: [FRENCH] });

        presenter.dispose();

        expect(presenter.vm.dialog).toBeNull();
    });

    describe("dialog texts", () => {
        it("titles the confirm with the copy's language", () => {
            const { presenter, open } = setup();
            open({ menuId: "main-de", title: "Hauptmenü", languageLabel: "German" });

            expect(presenter.vm.dialogTexts).toEqual({
                title: "Delete Hauptmenü (German)?",
                text: null,
                hint: null
            });
        });

        it("updates the blocked texts as copies leave, after the first read", () => {
            const { presenter, open } = setup();
            const titles: Array<string | null> = [];
            const stop = autorun(() => {
                titles.push(presenter.vm.dialogTexts?.title ?? null);
            });
            open({ copies: [FRENCH, GERMAN] });
            expect(presenter.vm.dialogTexts?.hint).toBe(
                "Delete stays off until no copies are left."
            );

            presenter.copyDetached("main-de");
            presenter.copyDetached("main-fr");
            stop();

            expect(titles[0]).toBeNull();
            expect(titles[titles.length - 1]).toBe("Main menu has no copies left");
            expect(presenter.vm.dialogTexts?.hint).toBeNull();
        });

        it("clears the texts on close and dispose", () => {
            const { presenter, open } = setup();
            open();
            presenter.closeDeleteDialog();
            expect(presenter.vm.dialogTexts).toBeNull();

            open({ copies: [FRENCH] });
            presenter.dispose();
            expect(presenter.vm.dialogTexts).toBeNull();
        });
    });
});
