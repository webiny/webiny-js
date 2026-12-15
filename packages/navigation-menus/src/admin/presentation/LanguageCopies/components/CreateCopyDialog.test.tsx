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
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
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
import { CreateCopyDialog } from "./CreateCopyDialog.js";

vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));

const LANGUAGES: LanguageDto[] = [
    { id: "en", code: "en", name: "English" },
    { id: "de", code: "de", name: "German" },
    { id: "it", code: "it", name: "Italian" }
];

const DATA: MenuCopiesData = {
    rootMenuId: "menu-1",
    root: { menuId: "menu-1", title: "Main", language: "en", status: "published" },
    copies: []
};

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

interface IRenderOptions {
    languages?: LanguageDto[];
    canPublish?: boolean;
    create?: ReturnType<typeof vi.fn>;
    /** The languages read fails. */
    languagesFail?: boolean;
}

const renderDialog = async (options: IRenderOptions = {}) => {
    const container = new Container();
    const create =
        options.create ??
        vi.fn(async () => Result.ok({ menu: { menuId: "copy-it" }, token: {}, warnings: [] }));
    const preview = vi.fn(async () =>
        Result.ok({
            nodes: 40,
            mapped: 31,
            missingTranslation: 9,
            needsTranslation: 40,
            languageTaken: false
        })
    );
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: vi.fn(async () => Result.ok(DATA))
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(CreateMenuCopyUseCase, {
        execute: create
    } as unknown as CreateMenuCopyUseCase.Interface);
    container.registerInstance(PreviewMenuCopyUseCase, {
        execute: preview
    } as unknown as PreviewMenuCopyUseCase.Interface);
    container.registerInstance(ChangeMenuSyncModeUseCase, {
        execute: vi.fn()
    } as unknown as ChangeMenuSyncModeUseCase.Interface);
    container.registerInstance(SyncMenuCopyUseCase, {
        execute: vi.fn()
    } as unknown as SyncMenuCopyUseCase.Interface);
    container.registerInstance(GetMenuSourceChangesUseCase, {
        execute: vi.fn()
    } as unknown as GetMenuSourceChangesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => true),
        canCreate: vi.fn(() => true),
        canDelete: vi.fn(() => true),
        canPublish: vi.fn(() => options.canPublish ?? true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.register(MenuBuildMessages).inSingletonScope();
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () => {
            if (options.languagesFail) {
                return Result.fail(new DomainError({ message: "Down" }));
            }
            return Result.ok(options.languages ?? LANGUAGES);
        })
    } as unknown as ListLanguagesUseCase.Interface);
    // The drawer's Detach dialog; this test never detaches.
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn()
    } as unknown as CheckMenuSlugUseCase.Interface);
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: vi.fn()
    } as unknown as DetachMenuCopyUseCase.Interface);
    container.register(DetachCopyPresenter);
    container.register(LanguageCopiesPresenter);
    const presenter = container.resolve(Abstraction);

    render(
        <AdminUiProvider>
            <CreateCopyDialog presenter={presenter} />
        </AdminUiProvider>
    );
    presenter.open({ menuId: "menu-1", listener: null });
    await waitFor(() => expect(presenter.vm.root).not.toBeNull());
    presenter.openCreate();
    await screen.findByText("Create language copy");
    return { presenter, create, preview };
};

const pickLanguage = async (name: string) => {
    fireEvent.keyDown(screen.getByRole("combobox", { name: /Language/ }), { key: "Enter" });
    const option = await screen.findByRole("option", { name });
    fireEvent.keyDown(option, { key: "Enter" });
};

describe("CreateCopyDialog", () => {
    it("offers the languages minus the original's, with Create disabled until one is picked", async () => {
        await renderDialog();
        const create = screen.getByRole<HTMLButtonElement>("button", { name: "Create copy" });
        expect(create.disabled).toBe(true);

        fireEvent.keyDown(screen.getByRole("combobox", { name: /Language/ }), { key: "Enter" });
        expect(await screen.findByRole("option", { name: "German (de)" })).toBeTruthy();
        expect(screen.getByRole("option", { name: "Italian (it)" })).toBeTruthy();
        expect(screen.queryByRole("option", { name: "English" })).toBeNull();
    });

    it("shows the preflight note and enables Create after a pick", async () => {
        const { preview } = await renderDialog();

        await pickLanguage("Italian (it)");

        await waitFor(() => expect(preview).toHaveBeenCalledTimes(1));
        expect(await screen.findByText(/31 of 40 nodes have a target in Italian/)).toBeTruthy();
        await waitFor(() =>
            expect(
                screen.getByRole<HTMLButtonElement>("button", { name: "Create copy" }).disabled
            ).toBe(false)
        );
    });

    it("lists the four modes with descriptions and disables publishing options without canPublish", async () => {
        await renderDialog({ canPublish: false });

        expect(screen.getByText("Nothing happens automatically. Use Sync now.")).toBeTruthy();
        expect(screen.getByText("Publishes together with the original.")).toBeTruthy();
        expect(
            screen.getByText("You can't publish menus, so publishing modes are off.")
        ).toBeTruthy();
        const radios = screen.getAllByRole<HTMLButtonElement>("radio");
        expect(radios).toHaveLength(4);
        expect(radios.map(radio => radio.disabled)).toEqual([false, false, true, true]);
    });

    it("shows the no-languages alert and keeps Create disabled", async () => {
        await renderDialog({ languages: [{ id: "en", code: "en", name: "English" }] });

        expect(await screen.findByText("There are no other languages to copy into.")).toBeTruthy();
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Create copy" }).disabled
        ).toBe(true);
    });

    it("shows a failed languages read, not the no-languages alert", async () => {
        await renderDialog({ languagesFail: true });

        expect(await screen.findByText("Couldn't load the languages.")).toBeTruthy();
        expect(screen.queryByText("There are no other languages to copy into.")).toBeNull();
        expect(
            screen.getByRole<HTMLButtonElement>("button", { name: "Create copy" }).disabled
        ).toBe(true);
    });

    it("creates the copy, closes the dialog and shows the toast", async () => {
        const { create, presenter } = await renderDialog();
        await pickLanguage("Italian (it)");
        await waitFor(() =>
            expect(
                screen.getByRole<HTMLButtonElement>("button", { name: "Create copy" }).disabled
            ).toBe(false)
        );

        fireEvent.click(screen.getByRole("button", { name: "Create copy" }));

        await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
        expect(create.mock.calls[0][0]).toMatchObject({ menuId: "menu-1", language: "it" });
        expect(await screen.findByText("Italian copy created.")).toBeTruthy();
        expect(presenter.vm.create).toBeNull();
    });
});
