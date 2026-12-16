// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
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
import { DiContainerProvider } from "@webiny/app";
import { RouterPresenter } from "@webiny/app/features/router/abstractions.js";
import { RouteElementRegistry } from "@webiny/app/presentation/router/abstractions.js";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/ListPresenter.js";
import { AssistantPageContext } from "@webiny/app-admin/features/assistantPageContext/AssistantPageContext.js";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions/index.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import type { MenuSlugCheck } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { CreateMenuUseCase } from "~/admin/features/CreateMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/admin/features/RetryMenuGroupDuplicate/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions/index.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions/index.js";
import { Routes } from "~/admin/routes.js";
import { MenuListView } from "./MenuListView.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/account_tree.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/settings.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_vert.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/edit.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/delete.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/content_copy.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/link_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/language.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

interface ISummaryOverrides extends Partial<MenuSummary> {}

interface IRenderOptions {
    summaries: MenuSummary[];
    truncated?: boolean;
    canDelete?: boolean;
    canEdit?: boolean;
    rebuildError?: DomainError;
    deleteError?: DomainError | NavigationMenuHasCopiesError;
    canCreate?: boolean;
    slugCheck?: MenuSlugCheck;
    retryError?: DomainError;
    outdatedMenus?: number;
    /** The first load of the summaries fails with this error. */
    firstLoadError?: DomainError;
}

interface IRenderResult {
    goToRoute: ReturnType<typeof vi.fn>;
    createMenu: ReturnType<typeof vi.fn>;
    checkMenuSlug: ReturnType<typeof vi.fn>;
    rebuildMenu: ReturnType<typeof vi.fn>;
    listMenuSummaries: ReturnType<typeof vi.fn>;
    failNextLoad: (error: DomainError) => void;
    getMenuCopies: ReturnType<typeof vi.fn>;
    retryDuplicate: ReturnType<typeof vi.fn>;
    detachMenuCopy: ReturnType<typeof vi.fn>;
    duplicateMenuGroup: ReturnType<typeof vi.fn>;
}

const createSummary = (overrides: ISummaryOverrides = {}): MenuSummary => ({
    menuId: "menu",
    title: "Menu",
    language: null,
    status: "draft",
    version: 1,
    savedOn: "2026-12-01T10:00:00.000Z",
    savedBy: { id: "user-1", displayName: "Jane", type: "admin" },
    modifiedBySync: false,
    groupId: "",
    slug: "menu",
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

const main = createSummary({
    menuId: "main",
    title: "Main menu",
    slug: "main",
    language: "en-US",
    status: "published",
    groupId: "group-main",
    rootMenuId: "main",
    copyCount: 2
});
const mainDe = createSummary({
    menuId: "main-de",
    title: "Hauptmenü",
    slug: "main",
    language: "de-DE",
    status: "published",
    groupId: "group-main",
    isRoot: false,
    rootMenuId: "main"
});
const mainFr = createSummary({
    menuId: "main-fr",
    title: "Menu principal",
    slug: "main",
    language: "fr-FR",
    status: "draft",
    groupId: "group-main",
    isRoot: false,
    rootMenuId: "main"
});
const footer = createSummary({ menuId: "footer", title: "Footer", slug: "footer" });
const publishedFooter = createSummary({
    menuId: "footer",
    title: "Footer",
    slug: "footer",
    status: "published",
    publishedRevisionId: "footer#0001"
});

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    // The status Select (Radix) needs these when it opens.
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(() => {
    cleanup();
});

const renderView = async (options: IRenderOptions): Promise<IRenderResult> => {
    const container = new Container();
    const list: MenuSummaryList = {
        items: options.summaries,
        truncated: options.truncated ?? false
    };
    let nextLoadError: DomainError | null = options.firstLoadError ?? null;
    const failNextLoad = (error: DomainError): void => {
        nextLoadError = error;
    };
    const listMenuSummaries = vi.fn(async () => {
        if (nextLoadError) {
            const error = nextLoadError;
            nextLoadError = null;
            return Result.fail(error);
        }
        return Result.ok(list);
    });
    container.registerInstance(ListMenuSummariesUseCase, {
        execute: listMenuSummaries
    } as unknown as ListMenuSummariesUseCase.Interface);
    container.registerInstance(DeleteMenuUseCase, {
        execute: vi.fn(async () => {
            if (options.deleteError) {
                return Result.fail(options.deleteError);
            }
            return Result.ok(undefined);
        })
    } as unknown as DeleteMenuUseCase.Interface);
    const rebuildMenu = vi.fn(async () => {
        if (options.rebuildError) {
            return Result.fail(options.rebuildError);
        }
        return Result.ok(true);
    });
    container.registerInstance(RebuildMenuUseCase, {
        execute: rebuildMenu
    } as unknown as RebuildMenuUseCase.Interface);
    const retryDuplicate = vi.fn(async () => {
        if (options.retryError) {
            return Result.fail(options.retryError);
        }
        return Result.ok(undefined);
    });
    container.registerInstance(RetryMenuGroupDuplicateUseCase, {
        execute: retryDuplicate
    } as unknown as RetryMenuGroupDuplicateUseCase.Interface);
    const detachMenuCopy = vi.fn(async () => Result.ok({}));
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detachMenuCopy
    } as unknown as DetachMenuCopyUseCase.Interface);
    const duplicateMenuGroup = vi.fn(async () =>
        Result.ok({
            groupId: "group-new",
            rootMenuId: "new#0001",
            slug: "footer-2",
            duplicating: true,
            slugLocked: false
        })
    );
    container.registerInstance(DuplicateMenuGroupUseCase, {
        execute: duplicateMenuGroup
    } as unknown as DuplicateMenuGroupUseCase.Interface);
    const createMenu = vi.fn(async () => Result.ok("new-menu#0001"));
    container.registerInstance(CreateMenuUseCase, {
        execute: createMenu
    } as unknown as CreateMenuUseCase.Interface);
    const checkMenuSlug = vi.fn(async () =>
        Result.ok(options.slugCheck ?? { available: true, takenByTitle: null })
    );
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: checkMenuSlug
    } as unknown as CheckMenuSlugUseCase.Interface);
    const goToRoute = vi.fn();
    const canCreate = options.canCreate ?? true;
    const canDelete = options.canDelete ?? true;
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canCreate: vi.fn(() => canCreate),
        canEdit: vi.fn(() => options.canEdit ?? true),
        canDelete: vi.fn(() => canDelete),
        canPublish: vi.fn(() => true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.registerInstance(GetCodeChangesUseCase, {
        execute: vi.fn(async () =>
            Result.ok({
                builtMenus: 5,
                outdatedMenus: options.outdatedMenus ?? 0,
                changes: [],
                truncated: false
            })
        )
    } as unknown as GetCodeChangesUseCase.Interface);
    container.registerInstance(RouterPresenter, {
        goToRoute,
        goBack: vi.fn(),
        getLink: vi.fn(() => "/navigation/menus/editor"),
        addTransitionGuard: vi.fn(),
        isTransitionBlocked: vi.fn(() => false),
        unblockTransition: vi.fn(),
        confirmTransition: vi.fn(),
        cancelTransition: vi.fn(),
        bootstrap: vi.fn()
    } as unknown as RouterPresenter.Interface);
    container.registerInstance(RouteElementRegistry, {
        register: vi.fn()
    } as unknown as RouteElementRegistry.Interface);
    const getMenuCopies = vi.fn(async () =>
        Result.ok({
            rootMenuId: "main",
            root: { menuId: "main", title: "Main menu", language: "en-US", status: "published" },
            copies: []
        })
    );
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: getMenuCopies
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(CreateMenuCopyUseCase, {
        execute: vi.fn()
    } as unknown as CreateMenuCopyUseCase.Interface);
    container.registerInstance(PreviewMenuCopyUseCase, {
        execute: vi.fn()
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
    container.register(MenuBuildMessages).inSingletonScope();
    container.register(AssistantPageContext).inSingletonScope();
    container.register(ListPresenter);

    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <MenuListView />
            </DiContainerProvider>
        </AdminUiProvider>
    );

    if (options.firstLoadError) {
        await screen.findByText("Couldn't load the menus.");
    } else if (options.summaries.length === 0) {
        await screen.findByText("No menus yet");
    } else {
        await screen.findAllByRole("row");
        await waitFor(() => expect(screen.queryByText(options.summaries[0].title)).not.toBeNull());
    }
    return {
        goToRoute,
        createMenu,
        checkMenuSlug,
        rebuildMenu,
        listMenuSummaries,
        failNextLoad,
        getMenuCopies,
        retryDuplicate,
        detachMenuCopy,
        duplicateMenuGroup
    };
};

const rowOf = (title: string): HTMLElement => {
    const row = screen.getByText(title).closest("tr");
    if (!row) {
        throw new Error(`Row ${title} not found.`);
    }
    return row;
};

/** The reason a disabled action gives to assistive technology (`aria-describedby`). */
const describedReason = (element: HTMLElement): string | null => {
    const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
};

/** Opens a filter Select by its label and picks the option. */
const pickFilterOption = async (filter: RegExp, option: string | RegExp): Promise<void> => {
    act(() => {
        fireEvent.keyDown(screen.getByRole("combobox", { name: filter }), { key: "Enter" });
    });
    const item = await screen.findByRole("option", { name: option });
    act(() => {
        fireEvent.keyDown(item, { key: "Enter" });
    });
};

const openRowMenu = async (title: string): Promise<HTMLElement[]> => {
    const trigger = within(rowOf(title)).getByRole("button", { name: "Menu actions" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    await screen.findByRole("menu");
    return screen.getAllByRole("menuitem");
};

/** The closest ancestor matching the selector, which the test expects to exist. */
const closestOf = (element: HTMLElement, selector: string): HTMLElement => {
    const found = element.closest<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
};

describe("MenuListView", () => {
    it("shows a root collapsed and its two copies after the expand toggle", async () => {
        await renderView({ summaries: [main, mainDe, mainFr] });

        expect(screen.getByText("Main menu")).toBeTruthy();
        expect(screen.queryByText("2 copies")).toBeNull();
        expect(screen.queryByText("Hauptmenü")).toBeNull();

        act(() => {
            screen.getByRole("button", { name: "Expand row" }).click();
        });

        expect(screen.getByText("Hauptmenü")).toBeTruthy();
        expect(screen.getByText("Menu principal")).toBeTruthy();
    });

    it("shows a danger alert with Try again and no rows when the load fails", async () => {
        const { listMenuSummaries } = await renderView({
            summaries: [footer],
            firstLoadError: new DomainError({ message: "Network down." })
        });

        expect(screen.getByText("Couldn't load the menus.")).toBeTruthy();
        expect(screen.queryByRole("row")).toBeNull();
        expect(screen.queryByText("Footer")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        await screen.findByText("Footer");
        expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        expect(screen.queryByText("Couldn't load the menus.")).toBeNull();
    });

    it("keeps the rows and shows the load error above them when a refresh fails", async () => {
        const other = createSummary({ menuId: "other", title: "Other", slug: "other" });
        const { failNextLoad, listMenuSummaries } = await renderView({
            summaries: [footer, other]
        });
        expect(screen.queryByText("Couldn't load the menus.")).toBeNull();

        failNextLoad(new DomainError({ message: "Network down." }));
        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[5]).getByText("Delete"));
        const dialog = await screen.findByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete menu" }));

        await screen.findByText("Couldn't load the menus.");
        expect(screen.getByText("Other")).toBeTruthy();
        expect(screen.getByText(/^Showing \d+ out of/)).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        await waitFor(() => expect(screen.queryByText("Couldn't load the menus.")).toBeNull());
        expect(screen.getByText("Other")).toBeTruthy();
        expect(listMenuSummaries).toHaveBeenCalledTimes(3);
    });

    it("shows No menus yet with New menu and the footer when there are no menus and no filters", async () => {
        await renderView({ summaries: [] });

        expect(screen.getByText("No menus yet")).toBeTruthy();
        expect(screen.getAllByRole("button", { name: "New menu" }).length).toBeGreaterThan(0);
        expect(screen.getByText("Showing 0 out of 0 menus.")).toBeTruthy();
        expect(screen.queryByText("No menus match your search or filters.")).toBeNull();
    });

    it("shows the filtered-empty state without a footer, and Clear filters brings the rows back", async () => {
        await renderView({ summaries: [footer] });
        expect(screen.getByText("Showing 1 out of 1 menu.")).toBeTruthy();

        fireEvent.change(screen.getByPlaceholderText("Search menus"), {
            target: { value: "zzz-no-match" }
        });

        await screen.findByText("No menus match your search or filters.");
        expect(screen.queryByText("No menus yet")).toBeNull();
        expect(screen.queryByText(/^Showing \d+ out of/)).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

        await screen.findByText("Footer");
        expect(screen.queryByText("No menus match your search or filters.")).toBeNull();
        expect(screen.getByPlaceholderText<HTMLInputElement>("Search menus").value).toBe("");
    });

    it("Clear filters resets the Status select to All", async () => {
        await renderView({ summaries: [publishedFooter, main] });

        await pickFilterOption(/Status/, "Draft");
        await screen.findByText("No menus match your search or filters.");

        fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

        await screen.findByText("Footer");
        expect(screen.getByText("Main menu")).toBeTruthy();
        const status = screen.getByRole("combobox", { name: /Status/ });
        expect(within(status).getByText("All")).toBeTruthy();
        expect(within(status).queryByText("Draft")).toBeNull();
    });

    it("does not apply the cleared Status again when a Language is chosen after Clear filters", async () => {
        await renderView({ summaries: [publishedFooter, main] });

        await pickFilterOption(/Status/, "Draft");
        await screen.findByText("No menus match your search or filters.");
        fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
        await screen.findByText("Main menu");

        await pickFilterOption(/Language/, /en-US/);

        await waitFor(() => expect(screen.queryByText("Footer")).toBeNull());
        expect(screen.getByText("Main menu")).toBeTruthy();
        expect(screen.queryByText("No menus match your search or filters.")).toBeNull();
    });

    it("shows the truncation alert above the table", async () => {
        await renderView({ summaries: [footer], truncated: true });

        expect(
            screen.getByText("Showing the first 1,000 menus. Search or filter to find the others.")
        ).toBeTruthy();
    });

    it("shows the code-changed line with an Open settings action", async () => {
        const { goToRoute } = await renderView({ summaries: [footer], outdatedMenus: 2 });

        await screen.findByText("Code changed since the last build");
        fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
        expect(goToRoute).toHaveBeenCalledWith(Routes.Settings);
    });

    it("shows no code-changed line when nothing is outdated", async () => {
        await renderView({ summaries: [footer], outdatedMenus: 0 });

        expect(screen.queryByText("Code changed since the last build")).toBeNull();
    });

    it("keeps the original as muted context without a status tag when a filter matches only a copy", async () => {
        await renderView({ summaries: [main, mainDe, mainFr] });

        // The status filter is a Select: open it, then pick "Draft".
        act(() => {
            fireEvent.keyDown(screen.getByRole("combobox", { name: /Status/ }), { key: "Enter" });
        });
        const draft = await screen.findByRole("option", { name: "Draft" });
        act(() => {
            fireEvent.keyDown(draft, { key: "Enter" });
        });

        await waitFor(() => expect(screen.getByText("Menu principal")).toBeTruthy());
        expect(screen.queryByText("Hauptmenü")).toBeNull();

        const root = rowOf("Main menu");
        expect(screen.getByText("Main menu").closest(".text-neutral-strong")).not.toBeNull();
        expect(within(root).queryByText("Published")).toBeNull();
        expect(within(rowOf("Menu principal")).getByText("Draft")).toBeTruthy();
    });

    it("lists Open, Menu settings, Language copies, Rebuild, Duplicate as new menu, then Delete in an original's row menu", async () => {
        await renderView({ summaries: [footer] });

        const items = await openRowMenu("Footer");

        expect(items.map(item => item.textContent)).toEqual([
            "Open",
            "Menu settings",
            "Language copies",
            "Rebuild",
            "Duplicate as new menu",
            "Delete"
        ]);
    });

    it("lists Detach and no Language copies in a copy's row menu", async () => {
        await renderView({ summaries: [main, mainDe] });
        act(() => {
            screen.getByRole("button", { name: "Expand row" }).click();
        });

        const items = await openRowMenu("Hauptmenü");

        expect(items.map(item => item.textContent)).toEqual([
            "Open",
            "Menu settings",
            "Rebuild",
            "Duplicate as new menu",
            "Detach",
            "Delete"
        ]);
    });

    it("opens the language copies drawer from the row menu without reading the list again", async () => {
        const { listMenuSummaries, getMenuCopies } = await renderView({ summaries: [main] });

        const items = await openRowMenu("Main menu");
        fireEvent.click(within(items[2]).getByText("Language copies"));

        expect(await screen.findByText("en-US · original")).toBeTruthy();
        expect(getMenuCopies).toHaveBeenCalledTimes(1);
        expect(listMenuSummaries).toHaveBeenCalledTimes(1);
    });

    it("opens the editor with the settings drawer from the row menu", async () => {
        const { goToRoute } = await renderView({ summaries: [footer] });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[1]).getByText("Menu settings"));

        await waitFor(() => expect(goToRoute).toHaveBeenCalledTimes(1));
        expect(goToRoute.mock.calls[0][1]).toEqual({ menuId: "footer", drawer: "settings" });
    });

    it("rebuilds from the row menu and shows the toast", async () => {
        const { rebuildMenu } = await renderView({ summaries: [publishedFooter] });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[3]).getByText("Rebuild"));

        await waitFor(() => expect(rebuildMenu).toHaveBeenCalledWith("footer"));
        expect(await screen.findByText("Rebuild started.")).toBeTruthy();
    });

    it("shows the row as building after a rebuild, without reading the list", async () => {
        const { listMenuSummaries } = await renderView({
            summaries: [{ ...publishedFooter, groupId: "footer" }]
        });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[3]).getByText("Rebuild"));

        await waitFor(() => expect(within(rowOf("Footer")).getByText("Building…")).toBeTruthy());
        expect(listMenuSummaries).toHaveBeenCalledTimes(1);
    });

    it("shows the error of a failing rebuild", async () => {
        await renderView({
            summaries: [publishedFooter],
            rebuildError: new DomainError({ message: "Build queue is down." })
        });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[3]).getByText("Rebuild"));

        expect(await screen.findByText("Build queue is down.")).toBeTruthy();
    });

    it("disables Rebuild on a menu with nothing published and describes why", async () => {
        const { rebuildMenu } = await renderView({ summaries: [footer] });

        const items = await openRowMenu("Footer");

        expect(items[3].getAttribute("aria-disabled")).toBe("true");
        expect(describedReason(items[3])).toBe("Publish the menu first.");
        fireEvent.click(items[3]);
        expect(rebuildMenu).not.toHaveBeenCalled();
    });

    it("disables Rebuild without the edit permission and describes why", async () => {
        const { rebuildMenu } = await renderView({ summaries: [footer], canEdit: false });

        const items = await openRowMenu("Footer");

        expect(items[3].getAttribute("aria-disabled")).toBe("true");
        expect(describedReason(items[3])).toBe("You are not allowed to rebuild menus.");
        fireEvent.click(items[3]);
        expect(rebuildMenu).not.toHaveBeenCalled();
    });

    it("disables Delete without the permission and describes why", async () => {
        await renderView({ summaries: [footer], canDelete: false });

        const items = await openRowMenu("Footer");
        const deleteItem = items[5];
        expect(deleteItem.getAttribute("aria-disabled")).toBe("true");

        expect(describedReason(deleteItem)).toBe("You are not allowed to delete menus.");
    });

    it("asks to confirm a delete", async () => {
        await renderView({ summaries: [footer] });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[5]).getByText("Delete"));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Delete Footer?")).toBeTruthy();
        expect(dialog.textContent).toContain(
            "This permanently deletes the menu and all its revisions. If it's published, it's removed from the website, and anything that loads footer gets no menu. This can't be undone."
        );
        expect(within(dialog).getByText("footer").tagName).toBe("CODE");
        expect(within(dialog).getByRole("button", { name: "Delete menu" })).toBeTruthy();
    });

    it("shows a toast after a delete", async () => {
        await renderView({ summaries: [footer] });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[5]).getByText("Delete"));
        const dialog = await screen.findByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete menu" }));

        expect(await screen.findByText("Footer deleted.")).toBeTruthy();
    });

    it("opens the blocked dialog for an original with copies", async () => {
        await renderView({ summaries: [main, mainDe, mainFr] });

        const items = await openRowMenu("Main menu");
        fireEvent.click(within(items[5]).getByText("Delete"));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Main menu can't be deleted yet")).toBeTruthy();
        expect(dialog.textContent).toContain(
            "Main menu is the original of 2 language copies. Delete each copy, or detach it to keep it as its own menu. Then delete Main menu."
        );
        // The line's title is the language label; it has no status line.
        expect(within(dialog).getByText("de-DE")).toBeTruthy();
        expect(within(dialog).getByText("fr-FR")).toBeTruthy();
        expect(within(dialog).queryByText("Published")).toBeNull();
        expect(within(dialog).queryByText("Draft")).toBeNull();
        expect(within(dialog).getAllByRole("button", { name: "Detach" })).toHaveLength(2);
        expect(within(dialog).getAllByRole("button", { name: "Delete" })).toHaveLength(2);
        expect(within(dialog).getByRole("button", { name: "Close" })).toBeTruthy();
        const button = within(dialog).getByRole("button", { name: "Delete menu" });
        expect(button.hasAttribute("disabled")).toBe(true);
        expect(describedReason(button)).toBe("Delete stays off until no copies are left.");
    });

    it("names a copy the list didn't load by its menu id in the blocked dialog", async () => {
        await renderView({
            summaries: [footer],
            deleteError: new NavigationMenuHasCopiesError("footer", ["ghost-copy"])
        });

        const items = await openRowMenu("Footer");
        fireEvent.click(within(items[5]).getByText("Delete"));
        const confirm = await screen.findByRole("dialog");
        fireEvent.click(within(confirm).getByRole("button", { name: "Delete menu" }));

        const dialog = await screen.findByText("Footer can't be deleted yet");
        const blocked = closestOf(dialog, "[role=dialog]");
        // The title falls back to the id: never an empty label.
        expect(within(blocked).getAllByText("ghost-copy")).toHaveLength(1);
        expect(blocked.textContent).toContain(
            "Footer is the original of 1 language copy. Delete it, or detach it to keep it as its own menu. Then delete Footer."
        );
    });

    it("disables Menu settings while the row cannot open and describes why", async () => {
        await renderView({
            summaries: [
                createSummary({
                    menuId: "copy",
                    title: "Copy of main",
                    slug: "copy-of-main",
                    duplicating: true,
                    duplicate: { created: 1, total: 3, running: true }
                })
            ]
        });

        const items = await openRowMenu("Copy of main");

        expect(items[0].getAttribute("aria-disabled")).toBe("true");
        expect(describedReason(items[0])).toBe("This menu opens once its duplication finishes.");
        expect(items[1].getAttribute("aria-disabled")).toBe("true");
        expect(describedReason(items[1])).toBe("This menu is still being duplicated.");
    });

    it("shows building and duplicating as one-line text, without the stacked loader", async () => {
        await renderView({
            summaries: [
                createSummary({
                    menuId: "building",
                    title: "Building menu",
                    slug: "building",
                    build: { ...footer.build, building: true }
                }),
                createSummary({
                    menuId: "copy",
                    title: "Copy of main",
                    slug: "copy-of-main",
                    duplicating: true,
                    duplicate: { created: 1, total: 3, running: true }
                })
            ]
        });

        const building = within(rowOf("Building menu")).getByText("Building…");
        const duplicating = within(rowOf("Copy of main")).getByText("Duplicating… 1 of 3");
        // The Loader puts its text under a spinner (an svg circle) in the same wrapper.
        expect(building.parentElement?.querySelector("circle")).toBeNull();
        expect(duplicating.parentElement?.querySelector("circle")).toBeNull();
    });

    it("explains why a menu is not built in a tooltip", async () => {
        await renderView({ summaries: [footer] });

        const text = within(rowOf("Footer")).getByText("Not built");
        expect(text.closest("[data-state]")).not.toBeNull();
        fireEvent.pointerMove(text);
        const tooltip = await screen.findByRole("tooltip", {}, { timeout: 2000 });
        expect(tooltip.textContent).toContain("Only published menus are built. Publish this menu.");
    });

    it("shows no tooltip on a built menu", async () => {
        await renderView({
            summaries: [
                createSummary({
                    menuId: "built",
                    title: "Built menu",
                    slug: "built",
                    build: {
                        building: false,
                        builtAt: "2026-12-01T10:00:00.000Z",
                        error: null,
                        failedLanguages: 0,
                        languages: 1
                    }
                })
            ]
        });

        const built = within(rowOf("Built menu"));
        expect(built.queryByText("Not built")).toBeNull();
        // A tooltip trigger carries `data-state`; a built menu's text has no trigger around it.
        expect(built.getByText(/^Built /).closest("[data-state]")).toBeNull();
    });

    it("shows a stopped duplicate as Duplication incomplete", async () => {
        await renderView({
            summaries: [
                createSummary({
                    menuId: "copy",
                    title: "Copy of main",
                    slug: "copy-of-main",
                    duplicating: true,
                    duplicate: { created: 1, total: 3, running: false }
                })
            ]
        });

        expect(within(rowOf("Copy of main")).getByText("Duplication incomplete")).toBeTruthy();
    });

    it("opens the New menu dialog", async () => {
        await renderView({ summaries: [footer] });

        fireEvent.click(screen.getByRole("button", { name: "New menu" }));

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("New menu")).toBeTruthy();
        expect(
            within(dialog).getByText("The website loads a menu by its identifier.")
        ).toBeTruthy();
        expect(
            within(dialog).getByText("Pick a language if you'll make language copies later.")
        ).toBeTruthy();
        expect(within(dialog).getByText("Any language")).toBeTruthy();
        expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeTruthy();
        const create = within(dialog).getByRole("button", { name: "Create menu" });
        expect(create.hasAttribute("disabled")).toBe(true);
    });

    it("fills the identifier from the title, checks it and creates the menu", async () => {
        const { createMenu, goToRoute } = await renderView({ summaries: [footer] });
        fireEvent.click(screen.getByRole("button", { name: "New menu" }));
        const dialog = await screen.findByRole("dialog");

        fireEvent.change(within(dialog).getByLabelText(/Title/), {
            target: { value: "Main menu" }
        });

        expect(within(dialog).getByLabelText<HTMLInputElement>(/Identifier/).value).toBe(
            "main-menu"
        );
        await waitFor(() => expect(within(dialog).getByText("Available")).toBeTruthy());
        const create = within(dialog).getByRole("button", { name: "Create menu" });
        expect(create.hasAttribute("disabled")).toBe(false);

        fireEvent.click(create);

        await waitFor(() => expect(goToRoute).toHaveBeenCalledTimes(1));
        expect(createMenu).toHaveBeenCalledWith({
            title: "Main menu",
            slug: "main-menu",
            language: null
        });
        expect(goToRoute.mock.calls[0][1]).toEqual({ menuId: "new-menu#0001" });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("creates the menu on Enter only once Create menu is enabled", async () => {
        const { createMenu, goToRoute } = await renderView({ summaries: [footer] });
        fireEvent.click(screen.getByRole("button", { name: "New menu" }));
        const dialog = await screen.findByRole("dialog");
        const title = within(dialog).getByLabelText(/Title/);

        fireEvent.change(title, { target: { value: "Main menu" } });
        fireEvent.keyDown(title, { key: "Enter" });
        expect(createMenu).not.toHaveBeenCalled();

        await waitFor(() => expect(within(dialog).getByText("Available")).toBeTruthy());
        fireEvent.keyDown(within(dialog).getByLabelText(/Identifier/), { key: "Enter" });

        await waitFor(() => expect(goToRoute).toHaveBeenCalledTimes(1));
        expect(createMenu).toHaveBeenCalledTimes(1);
        expect(createMenu).toHaveBeenCalledWith({
            title: "Main menu",
            slug: "main-menu",
            language: null
        });
    });

    it("names the menu that already uses the identifier and keeps Create menu off", async () => {
        await renderView({
            summaries: [footer],
            slugCheck: { available: false, takenByTitle: "Main menu" }
        });
        fireEvent.click(screen.getByRole("button", { name: "New menu" }));
        const dialog = await screen.findByRole("dialog");

        fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: "Main" } });

        await waitFor(() =>
            expect(within(dialog).getByText("Main menu already uses this identifier.")).toBeTruthy()
        );
        expect(
            within(dialog).getByRole("button", { name: "Create menu" }).hasAttribute("disabled")
        ).toBe(true);
    });

    it("disables New menu with the reason without the create permission", async () => {
        await renderView({ summaries: [footer], canCreate: false });

        const button = screen.getByRole("button", { name: "New menu" });

        expect(button.hasAttribute("disabled")).toBe(true);
        expect(describedReason(button)).toBe("You are not allowed to create menus.");
    });
    describe("lifecycle", () => {
        const stopped = createSummary({
            menuId: "stopped",
            title: "Stopped copy",
            slug: "stopped-copy",
            groupId: "group-stopped",
            rootMenuId: "stopped",
            duplicating: true,
            duplicate: { created: 1, total: 3, running: false }
        });
        const running = createSummary({
            menuId: "running",
            title: "Running copy",
            slug: "running-copy",
            groupId: "group-running",
            rootMenuId: "running",
            copyCount: 1,
            duplicating: true,
            duplicate: { created: 1, total: 3, running: true }
        });

        const expandMain = () => {
            act(() => {
                screen.getByRole("button", { name: "Expand row" }).click();
            });
        };

        const openBlocked = async (): Promise<HTMLElement> => {
            const items = await openRowMenu("Main menu");
            fireEvent.click(within(items[5]).getByText("Delete"));
            return screen.findByRole("dialog");
        };

        describe("row menu", () => {
            it("shows Retry duplicate then Delete on a stopped duplicate", async () => {
                await renderView({ summaries: [stopped] });

                const items = await openRowMenu("Stopped copy");

                expect(items.map(item => item.textContent)).toEqual(["Retry duplicate", "Delete"]);
            });

            it("disables Menu settings, Language copies and Duplicate on a running duplicate", async () => {
                await renderView({ summaries: [running] });

                const items = await openRowMenu("Running copy");

                expect(items.map(item => item.textContent)).toEqual([
                    "Open",
                    "Menu settings",
                    "Language copies",
                    "Rebuild",
                    "Duplicate as new menu",
                    "Delete"
                ]);
                const reason = "This menu is still being duplicated.";
                expect(items[1].getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(items[1])).toBe(reason);
                expect(items[2].getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(items[2])).toBe(reason);
                expect(items[4].getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(items[4])).toBe(reason);
            });

            it("disables Detach on a copy of a running duplicate", async () => {
                await renderView({
                    summaries: [
                        running,
                        createSummary({
                            menuId: "running-de",
                            title: "Running DE",
                            slug: "running-copy",
                            language: "de-DE",
                            groupId: "group-running",
                            isRoot: false,
                            rootMenuId: "running",
                            duplicating: true,
                            duplicate: { created: 1, total: 3, running: true }
                        })
                    ]
                });
                act(() => {
                    screen.getByRole("button", { name: "Expand row" }).click();
                });

                const items = await openRowMenu("Running DE");

                const detach = items.find(item => item.textContent === "Detach");
                expect(detach?.getAttribute("aria-disabled")).toBe("true");
                if (!detach) {
                    throw new Error("Expected the Detach item.");
                }
                expect(describedReason(detach)).toBe("This menu is still being duplicated.");
            });

            it("retries a stopped duplicate from the row menu and shows the group running", async () => {
                const { retryDuplicate } = await renderView({ summaries: [stopped] });

                const items = await openRowMenu("Stopped copy");
                fireEvent.click(within(items[0]).getByText("Retry duplicate"));

                await waitFor(() => expect(retryDuplicate).toHaveBeenCalledWith("group-stopped"));
                expect(await within(rowOf("Stopped copy")).findByText("Duplicating…")).toBeTruthy();
            });

            it("disables Retry duplicate without the create permission and explains it", async () => {
                await renderView({ summaries: [stopped], canCreate: false });

                const items = await openRowMenu("Stopped copy");

                expect(items[0].getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(items[0])).toBe("You are not allowed to create menus.");
            });

            it("titles the delete confirm of a copy with its language", async () => {
                await renderView({ summaries: [main, mainDe] });
                expandMain();

                const items = await openRowMenu("Hauptmenü");
                fireEvent.click(within(items[5]).getByText("Delete"));

                const dialog = await screen.findByRole("dialog");
                expect(within(dialog).getByText("Delete Hauptmenü (de-DE)?")).toBeTruthy();
            });

            it("opens the Detach dialog from a copy's row menu and toasts after a detach", async () => {
                const { detachMenuCopy, listMenuSummaries } = await renderView({
                    summaries: [main, mainDe]
                });
                expandMain();

                const items = await openRowMenu("Hauptmenü");
                fireEvent.click(within(items[4]).getByText("Detach"));

                const dialog = await screen.findByRole("dialog");
                expect(within(dialog).getByText("Detach de-DE copy?")).toBeTruthy();
                fireEvent.change(within(dialog).getByRole("textbox", { name: /New identifier/ }), {
                    target: { value: "main-de" }
                });
                await waitFor(() => expect(within(dialog).getByText("Available")).toBeTruthy());
                fireEvent.click(within(dialog).getByRole("button", { name: "Detach" }));

                await waitFor(() =>
                    expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de")
                );
                expect(
                    await screen.findByText("Hauptmenü (de-DE) is now its own menu.")
                ).toBeTruthy();
                await waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            });

            it("duplicates from the row menu, toasts and reads the list once more", async () => {
                const { duplicateMenuGroup, listMenuSummaries } = await renderView({
                    summaries: [footer]
                });

                const items = await openRowMenu("Footer");
                fireEvent.click(within(items[4]).getByText("Duplicate as new menu"));

                const dialog = await screen.findByRole("dialog");
                expect(within(dialog).getByLabelText<HTMLInputElement>(/Title/).value).toBe(
                    "Footer (copy)"
                );
                await waitFor(() => expect(within(dialog).getByText("Available")).toBeTruthy());
                fireEvent.click(within(dialog).getByRole("button", { name: "Duplicate" }));

                await waitFor(() => expect(duplicateMenuGroup).toHaveBeenCalledTimes(1));
                expect(
                    await screen.findByText(
                        "Footer (copy) is being duplicated. It opens from the menu list once it's ready."
                    )
                ).toBeTruthy();
                await waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
                // The re-read's own answer is in: anything it would start has started by now.
                await act(async () => {
                    await listMenuSummaries.mock.results[1].value;
                });
                expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            });
        });

        describe("status cell", () => {
            it("shows Retry beside Duplication incomplete and retries", async () => {
                const { retryDuplicate } = await renderView({ summaries: [stopped] });

                fireEvent.click(
                    within(rowOf("Stopped copy")).getByRole("button", { name: "Retry" })
                );

                await waitFor(() => expect(retryDuplicate).toHaveBeenCalledWith("group-stopped"));
            });

            it("has no Retry without the create permission", async () => {
                await renderView({ summaries: [stopped], canCreate: false });

                expect(
                    within(rowOf("Stopped copy")).queryByRole("button", { name: "Retry" })
                ).toBeNull();
            });

            it("has no Retry on a running duplicate", async () => {
                await renderView({ summaries: [running] });

                expect(
                    within(rowOf("Running copy")).queryByRole("button", { name: "Retry" })
                ).toBeNull();
            });

            it("toasts a failed retry", async () => {
                await renderView({
                    summaries: [stopped],
                    retryError: new DomainError({ message: "Retry refused." })
                });

                fireEvent.click(
                    within(rowOf("Stopped copy")).getByRole("button", { name: "Retry" })
                );

                expect(await screen.findByText("Retry refused.")).toBeTruthy();
            });
        });

        describe("blocked dialog", () => {
            it("confirms a copy delete and returns to the dialog without the copy", async () => {
                const { listMenuSummaries } = await renderView({
                    summaries: [main, mainDe, mainFr]
                });
                const blocked = await openBlocked();

                const lines = within(blocked).getAllByRole("button", { name: "Delete" });
                fireEvent.click(lines[0]);

                const confirm = await screen.findByText("Delete Hauptmenü (de-DE)?");
                const dialog = closestOf(confirm, "[role=dialog]");
                fireEvent.click(within(dialog).getByRole("button", { name: "Delete menu" }));

                const back = await screen.findByText("Main menu can't be deleted yet");
                const backDialog = closestOf(back, "[role=dialog]");
                expect(within(backDialog).queryByText("de-DE")).toBeNull();
                expect(within(backDialog).getByText("fr-FR")).toBeTruthy();
                await waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            });

            it("returns to the dialog with the copy after cancelling the confirm", async () => {
                await renderView({ summaries: [main, mainDe, mainFr] });
                const blocked = await openBlocked();
                fireEvent.click(within(blocked).getAllByRole("button", { name: "Delete" })[0]);
                const confirm = await screen.findByText("Delete Hauptmenü (de-DE)?");

                fireEvent.click(
                    within(closestOf(confirm, "[role=dialog]")).getByRole("button", {
                        name: "Cancel"
                    })
                );

                const back = await screen.findByText("Main menu can't be deleted yet");
                expect(within(closestOf(back, "[role=dialog]")).getByText("de-DE")).toBeTruthy();
            });

            it("opens Detach from a copy line and returns to the dialog on cancel", async () => {
                await renderView({ summaries: [main, mainDe, mainFr] });
                const blocked = await openBlocked();

                fireEvent.click(within(blocked).getAllByRole("button", { name: "Detach" })[0]);

                const detach = await screen.findByText("Detach de-DE copy?");
                // The blocked dialog steps aside while Detach is open.
                expect(screen.queryByText("Main menu can't be deleted yet")).toBeNull();
                expect(screen.getAllByRole("dialog")).toHaveLength(1);
                fireEvent.click(
                    within(closestOf(detach, "[role=dialog]")).getByRole("button", {
                        name: "Cancel"
                    })
                );
                const back = await screen.findByText("Main menu can't be deleted yet");
                expect(within(closestOf(back, "[role=dialog]")).getByText("de-DE")).toBeTruthy();
            });

            it("words the dialog for an original with no copy left", async () => {
                await renderView({ summaries: [main, mainDe] });
                const blocked = await openBlocked();
                fireEvent.click(within(blocked).getByRole("button", { name: "Delete" }));
                const confirm = await screen.findByText("Delete Hauptmenü (de-DE)?");
                fireEvent.click(
                    within(closestOf(confirm, "[role=dialog]")).getByRole("button", {
                        name: "Delete menu"
                    })
                );

                const title = await screen.findByText("Main menu has no copies left");
                const dialog = closestOf(title, "[role=dialog]");
                expect(dialog.textContent).toContain("You can delete Main menu now.");
                expect(dialog.textContent).not.toContain("can't be deleted yet");
                expect(dialog.textContent).not.toContain("0 language copies");
            });

            it("enables Delete menu once no copy is left and confirms the original", async () => {
                await renderView({ summaries: [main, mainDe] });
                const blocked = await openBlocked();
                const deleteMenu = within(blocked).getByRole("button", { name: "Delete menu" });
                expect(deleteMenu.hasAttribute("disabled")).toBe(true);

                fireEvent.click(within(blocked).getByRole("button", { name: "Delete" }));
                const confirm = await screen.findByText("Delete Hauptmenü (de-DE)?");
                fireEvent.click(
                    within(closestOf(confirm, "[role=dialog]")).getByRole("button", {
                        name: "Delete menu"
                    })
                );
                const back = await screen.findByText("Main menu has no copies left");
                const backDialog = closestOf(back, "[role=dialog]");
                const enabled = within(backDialog).getByRole("button", { name: "Delete menu" });
                expect(enabled.hasAttribute("disabled")).toBe(false);

                fireEvent.click(enabled);

                expect(await screen.findByText("Delete Main menu?")).toBeTruthy();
            });
        });
    });
});
