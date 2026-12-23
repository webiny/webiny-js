// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { LanguageCopiesPresenter as Abstraction } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { LanguageCopiesDrawer } from "./LanguageCopiesDrawer.js";

vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/sync.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_horiz.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/link_off.svg", () => ({ ReactComponent: () => null }));

interface IRenderOptions {
    copies: MenuCopyItem[];
    canEdit?: boolean;
    canCreate?: boolean;
    canPublish?: boolean;
    changeMode?: ReturnType<typeof vi.fn>;
    sync?: ReturnType<typeof vi.fn>;
    sourceChanges?: ReturnType<typeof vi.fn>;
    listener?: Abstraction.Listener;
}

const copyItem = (patch: Partial<MenuCopyItem> = {}): MenuCopyItem => ({
    menuId: "copy-de",
    title: "Hauptmenü",
    language: "de",
    status: "draft",
    syncMode: "draft",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
    syncError: null,
    ...patch
});

const dataOf = (copies: MenuCopyItem[]): MenuCopiesData => ({
    rootMenuId: "menu-1",
    root: { menuId: "menu-1", title: "Main menu", language: "en", status: "published" },
    copies
});

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(() => {
    cleanup();
});

const renderDrawer = async (options: IRenderOptions) => {
    const container = new Container();
    let data = dataOf(options.copies);
    const sourceChanges =
        options.sourceChanges ??
        vi.fn(async () =>
            Result.ok([
                {
                    kind: "added",
                    sourceNodeId: "n1",
                    nodeId: null,
                    title: "Blog",
                    settings: null,
                    fieldLabels: null
                }
            ])
        );
    const changeMode =
        options.changeMode ??
        vi.fn(async (_id: string, syncMode: string) =>
            Result.ok({
                menuId: "copy-de",
                groupId: "menu-1",
                source: "menu-1",
                syncMode
            })
        );
    const sync = options.sync ?? vi.fn(async () => Result.ok(undefined));
    const getMenuCopies = vi.fn(async () => Result.ok(data));
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: getMenuCopies
    } as unknown as GetMenuCopiesUseCase.Interface);
    // A detach takes the copy out of the group: the next read no longer lists it.
    const detach = vi.fn(async (menuId: string, slug: string) => {
        const copies = data.copies.filter(copy => copy.menuId !== menuId);
        data = { ...data, copies };
        return Result.ok({
            groupId: menuId,
            rootMenuId: menuId,
            slug,
            duplicating: false,
            slugLocked: false
        });
    });
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detach
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.register(DetachCopyPresenter);
    container.registerInstance(CreateMenuCopyUseCase, {
        execute: vi.fn()
    } as unknown as CreateMenuCopyUseCase.Interface);
    container.registerInstance(PreviewMenuCopyUseCase, {
        execute: vi.fn()
    } as unknown as PreviewMenuCopyUseCase.Interface);
    container.registerInstance(ChangeMenuSyncModeUseCase, {
        execute: changeMode
    } as unknown as ChangeMenuSyncModeUseCase.Interface);
    container.registerInstance(SyncMenuCopyUseCase, {
        execute: sync
    } as unknown as SyncMenuCopyUseCase.Interface);
    container.registerInstance(GetMenuSourceChangesUseCase, {
        execute: sourceChanges
    } as unknown as GetMenuSourceChangesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => options.canEdit ?? true),
        canCreate: vi.fn(() => options.canCreate ?? true),
        canDelete: vi.fn(() => true),
        canPublish: vi.fn(() => options.canPublish ?? true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.register(MenuBuildMessages).inSingletonScope();
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () =>
            Result.ok([
                { id: "en", code: "en", name: "English" },
                { id: "de", code: "de", name: "German" },
                { id: "fr", code: "fr", name: "French" }
            ])
        )
    } as unknown as ListLanguagesUseCase.Interface);
    container.register(LanguageCopiesPresenter);
    const presenter = container.resolve(Abstraction);
    const onOpenMenu = vi.fn();

    render(
        <AdminUiProvider>
            <LanguageCopiesDrawer presenter={presenter} onOpenMenu={onOpenMenu} />
        </AdminUiProvider>
    );
    presenter.open({ menuId: "menu-1", listener: options.listener ?? null });
    await screen.findByText("English · original");
    return { presenter, onOpenMenu, changeMode, sync, sourceChanges, detach, getMenuCopies };
};

/** The closest ancestor matching the selector, which the test expects to exist. */
const closestOf = (element: HTMLElement, selector: string): HTMLElement => {
    const found = element.closest<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
};

describe("LanguageCopiesDrawer", () => {
    it("shows the title, the original and a section per copy with its tags and progress", async () => {
        await renderDrawer({
            copies: [
                copyItem({
                    sourceHasChanges: true,
                    syncMode: "manual",
                    flags: { nodes: 10, translated: 4, needsTranslation: 0, missingTranslation: 0 }
                })
            ]
        });

        expect(screen.getByText("Language copies")).toBeTruthy();
        expect(screen.getByText("Main menu")).toBeTruthy();
        expect(screen.getByText("German")).toBeTruthy();
        expect(screen.getByText("Original has changes")).toBeTruthy();
        expect(screen.getByText("4 of 10 nodes translated")).toBeTruthy();
    });

    it("shows the mode select with the selected description", async () => {
        await renderDrawer({ copies: [copyItem()] });

        expect(
            screen.getByText("Changes from the original arrive as a draft. You publish.")
        ).toBeTruthy();
        expect(screen.getByRole("combobox", { name: /Sync mode/ })).toBeTruthy();
    });

    it("shows the publishing note without canPublish", async () => {
        await renderDrawer({ copies: [copyItem()], canPublish: false });

        expect(
            screen.getByText("You can't publish menus, so publishing modes are off.")
        ).toBeTruthy();
    });

    it("syncs the copy with Sync now and opens it with Open", async () => {
        const { sync, onOpenMenu } = await renderDrawer({ copies: [copyItem()] });

        fireEvent.click(screen.getByRole("button", { name: "Sync now" }));
        await waitFor(() => expect(sync).toHaveBeenCalledTimes(1));

        fireEvent.click(screen.getByRole("button", { name: "Open" }));
        expect(onOpenMenu).toHaveBeenCalledWith("copy-de");
    });

    it("shows Syncing… on a disabled button while Sync now runs and the label returns after", async () => {
        let finish: (value: Result<undefined, DomainError>) => void = () => undefined;
        const sync = vi.fn(
            () => new Promise<Result<undefined, DomainError>>(resolve => (finish = resolve))
        );
        await renderDrawer({ copies: [copyItem()], sync });

        fireEvent.click(screen.getByRole("button", { name: "Sync now" }));

        const pending = await screen.findByRole<HTMLButtonElement>("button", { name: "Syncing…" });
        expect(pending.disabled).toBe(true);
        finish(Result.fail(new DomainError({ message: "Busy." })));
        await screen.findByText("Busy.");
        expect(screen.queryByRole("button", { name: "Syncing…" })).toBeNull();
        expect(screen.getByRole("button", { name: "Sync now" })).toBeTruthy();
    });

    it("shows the sync error", async () => {
        await renderDrawer({
            copies: [copyItem({ syncError: { message: "Boom", at: "2026-12-10T10:00:00.000Z" } })]
        });

        const alert = screen.getByRole("alert");
        expect(alert.textContent).toMatch(/Sync failed .+: Boom/);
        expect(alert.textContent).not.toContain("Sync failed: Boom");
    });

    it("retries a failed sync with Try again, disabled by the Sync now reason", async () => {
        const { sync } = await renderDrawer({
            copies: [copyItem({ syncError: { message: "Boom", at: "2026-12-10T10:00:00.000Z" } })]
        });

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        await waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
    });

    it("shows Syncing… on Try again while the sync runs", async () => {
        let finish: (value: Result<undefined, DomainError>) => void = () => undefined;
        const sync = vi.fn(
            () => new Promise<Result<undefined, DomainError>>(resolve => (finish = resolve))
        );
        await renderDrawer({
            copies: [copyItem({ syncError: { message: "Boom", at: "2026-12-10T10:00:00.000Z" } })],
            sync
        });

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        await waitFor(() => {
            const syncing = screen.getAllByRole("button", { name: "Syncing…" });
            expect(syncing).toHaveLength(2);
        });
        finish(Result.ok(undefined));
        await waitFor(() => expect(screen.queryByRole("button", { name: "Syncing…" })).toBeNull());
    });

    it("disables Try again while a sync is requested", async () => {
        await renderDrawer({
            copies: [
                copyItem({
                    syncPending: true,
                    syncError: { message: "Boom", at: "2026-12-10T10:00:00.000Z" }
                })
            ]
        });

        const retry = screen.getByRole<HTMLButtonElement>("button", { name: "Try again" });
        expect(retry.disabled).toBe(true);
    });

    it("lays a copy out as a bordered block without a separator", async () => {
        await renderDrawer({ copies: [copyItem()] });

        const block = screen.getByText("German").closest("div.border-sm");
        expect(block?.className).toContain("border-neutral-dimmed");
        expect(block?.className).toContain("rounded-lg-plus");
        expect(block?.className).toContain("p-md");
        expect(block?.querySelector("hr, [role=separator]")).toBeNull();
        expect(screen.getByText("German").className).toContain("font-semibold");
    });

    it("disables the publishing options without canPublish and says why", async () => {
        const { changeMode } = await renderDrawer({ copies: [copyItem()], canPublish: false });

        fireEvent.click(screen.getByRole("combobox", { name: /Sync mode/ }));
        const option = await screen.findByRole("option", { name: "Publish (with original)" });
        expect(option.hasAttribute("data-disabled")).toBe(true);
        fireEvent.click(option);

        expect(changeMode).not.toHaveBeenCalled();
        expect(
            screen.getByText("You can't publish menus, so publishing modes are off.")
        ).toBeTruthy();
    });

    it("shows the changes accordion only with sourceHasChanges and loads on open", async () => {
        const { sourceChanges } = await renderDrawer({
            copies: [
                copyItem({ menuId: "copy-de", sourceHasChanges: true }),
                copyItem({ menuId: "copy-fr", language: "fr", title: "Menu principal" })
            ]
        });

        const title = "What changed in English since the last sync";
        expect(screen.getAllByText(title)).toHaveLength(1);
        expect(sourceChanges).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText(title));
        await waitFor(() => expect(sourceChanges).toHaveBeenCalledTimes(1));
        expect(await screen.findByText("Blog")).toBeTruthy();
        expect(screen.getByText("Added")).toBeTruthy();
    });

    it("says so when the original has no changes to list", async () => {
        const sourceChanges = vi.fn(async () => Result.ok([]));
        await renderDrawer({ copies: [copyItem({ sourceHasChanges: true })], sourceChanges });

        fireEvent.click(screen.getByText("What changed in English since the last sync"));

        expect(await screen.findByText("No changes since the last sync.")).toBeTruthy();
    });

    it("does not say there are no changes before the first load finished", async () => {
        const sourceChanges = vi.fn(() => new Promise<never>(() => undefined));
        await renderDrawer({ copies: [copyItem({ sourceHasChanges: true })], sourceChanges });

        fireEvent.click(screen.getByText("What changed in English since the last sync"));
        await waitFor(() => expect(sourceChanges).toHaveBeenCalledTimes(1));

        expect(screen.queryByText("No changes since the last sync.")).toBeNull();
    });

    it("disables the footer button with its reason without canCreate", async () => {
        await renderDrawer({ copies: [], canCreate: false });

        const button = screen.getByRole<HTMLButtonElement>("button", {
            name: "Create language copy"
        });
        expect(button.disabled).toBe(true);
        expect(within(document.body).getAllByText(/not allowed to create/i).length).toBeGreaterThan(
            0
        );
    });

    it("opens the create dialog from the footer button", async () => {
        const { presenter } = await renderDrawer({ copies: [] });

        fireEvent.click(screen.getByRole("button", { name: "Create language copy" }));

        await waitFor(() => expect(presenter.vm.create).not.toBeNull());
    });
    describe("detach", () => {
        /** The reason a disabled action gives to assistive technology (`aria-describedby`). */
        const describedReason = (element: HTMLElement): string | null => {
            const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
            return id ? (document.getElementById(id)?.textContent ?? null) : null;
        };

        const openCopyMenu = async (languageLabel: string): Promise<HTMLElement> => {
            const trigger = screen.getByRole("button", { name: `${languageLabel} copy actions` });
            fireEvent.keyDown(trigger, { key: "Enter" });
            await screen.findByRole("menu");
            return screen.getByRole("menuitem", { name: "Detach" });
        };

        it("detaches a copy from its menu, toasts, reads the copies once and tells the host", async () => {
            const listener: Abstraction.Listener = {
                copiesRead: vi.fn(),
                copiesChanged: vi.fn(),
                copyDetached: vi.fn(),
                hasUnsavedChanges: vi.fn(() => false),
                isSaving: vi.fn(() => false)
            };
            const { detach, getMenuCopies } = await renderDrawer({
                copies: [copyItem(), copyItem({ menuId: "copy-fr", language: "fr" })],
                listener
            });

            const item = await openCopyMenu("German");
            fireEvent.click(within(item).getByText("Detach"));
            const title = await screen.findByText("Detach German copy?");
            const dialog = closestOf(title, "[role=dialog]");
            fireEvent.change(within(dialog).getByRole("textbox", { name: /New identifier/ }), {
                target: { value: "main-de" }
            });
            await waitFor(() =>
                expect(
                    within(dialog).getByRole<HTMLButtonElement>("button", { name: "Detach" })
                        .disabled
                ).toBe(false)
            );
            fireEvent.click(within(dialog).getByRole("button", { name: "Detach" }));

            await waitFor(() => expect(detach).toHaveBeenCalledWith("copy-de", "main-de"));
            expect(await screen.findByText("Hauptmenü (German) is now its own menu.")).toBeTruthy();
            await waitFor(() => expect(listener.copyDetached).toHaveBeenCalledWith("copy-de"));
            expect(getMenuCopies).toHaveBeenCalledTimes(2);
            expect(screen.queryByRole("button", { name: "German copy actions" })).toBeNull();
            expect(screen.getByRole("button", { name: "French copy actions" })).toBeTruthy();
        });

        it("disables Detach with its reason on the host's dirty copy", async () => {
            const listener: Abstraction.Listener = {
                copiesRead: vi.fn(),
                copiesChanged: vi.fn(),
                copyDetached: vi.fn(),
                hasUnsavedChanges: vi.fn((menuId: string) => menuId === "copy-de"),
                isSaving: vi.fn(() => false)
            };
            await renderDrawer({ copies: [copyItem()], listener });

            const item = await openCopyMenu("German");

            expect(item.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(item)).toBe("Save or discard your changes first.");
        });

        it("disables Detach without canEdit", async () => {
            await renderDrawer({ copies: [copyItem()], canEdit: false });

            const item = await openCopyMenu("German");

            expect(item.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(item)).toBe("You are not allowed to edit menus.");
        });
    });
});
