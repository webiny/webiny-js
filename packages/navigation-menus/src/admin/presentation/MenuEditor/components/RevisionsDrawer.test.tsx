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
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { RouterPresenter } from "@webiny/app/features/router/abstractions.js";
import { RouteElementRegistry } from "@webiny/app/presentation/router/abstractions.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { Routes } from "~/admin/routes.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { RevisionDeleteOutcome } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import { RevisionsPresenter as Abstraction } from "~/admin/presentation/MenuEditor/Revisions/abstractions.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import { RevisionsDrawer } from "./RevisionsDrawer.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/more_vert.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    host?: Partial<MenuEditorVm>;
    listError?: DomainError;
    items?: MenuRevisionItem[];
    /** `deleteRevision` puts this error on the drawer and resolves "failed", as the editor does. */
    deleteError?: string;
}

const SAVED_ON = "2026-12-04T10:00:00.000Z";

const item = (version: number, status: string, savedBy: boolean): MenuRevisionItem => ({
    id: `main#000${version}`,
    version,
    status,
    savedOn: SAVED_ON,
    savedBy: savedBy ? { id: "u1", displayName: "Ana Horvat", type: "admin" } : null,
    bySync: false
});

/** Revision 3 is the latest draft, 2 the published one, 1 unpublished. */
const ITEMS: MenuRevisionItem[] = [
    item(3, "draft", true),
    item(2, "published", true),
    item(1, "unpublished", false)
];

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

afterEach(() => {
    cleanup();
});

const setup = async (options: ISetupOptions = {}) => {
    const container = new Container();
    container.registerInstance(ListMenuRevisionsUseCase, {
        execute: vi.fn(async () => {
            if (options.listError) {
                return Result.fail(options.listError);
            }
            return Result.ok(options.items ?? ITEMS);
        })
    } as unknown as ListMenuRevisionsUseCase.Interface);
    container.register(RevisionsPresenter);
    const revisions = container.resolve(Abstraction);
    const vm = {
        menuId: "main",
        latestRevisionId: "main#0003",
        publishedRevisionId: "main#0002",
        viewingRevision: null,
        dirty: false,
        saving: false,
        building: false,
        duplicating: false,
        publishDisabledReason: null,
        canPublish: true,
        canUnpublish: true,
        canDelete: true,
        ...options.host
    } as unknown as MenuEditorVm;
    revisions.attach({ vm } as unknown as EditorHost);

    const goToRoute = vi.fn();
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

    const publishRevision = vi.fn(async () => undefined);
    const unpublish = vi.fn(async () => undefined);
    const deleteRevision = vi.fn(async (): Promise<RevisionDeleteOutcome> => {
        if (options.deleteError) {
            revisions.setError(options.deleteError);
            return "failed";
        }
        return "deleted";
    });
    const presenter = {
        vm,
        revisions,
        publishRevision,
        unpublish,
        deleteRevision
    } as unknown as MenuEditorPresenter.Interface;

    await revisions.show();
    render(
        <AdminUiProvider>
            <DiContainerProvider container={container}>
                <RevisionsDrawer presenter={presenter} />
            </DiContainerProvider>
        </AdminUiProvider>
    );
    return { goToRoute, publishRevision, unpublish, deleteRevision };
};

const openMenu = async (version: number): Promise<HTMLElement[]> => {
    const triggers = screen.getAllByRole("button", { name: "Revision actions" });
    // Rows are listed latest first: revision 3, 2, 1.
    fireEvent.keyDown(triggers[3 - version], { key: "Enter" });
    await screen.findByRole("menu");
    return screen.getAllByRole("menuitem");
};

const itemNamed = (items: HTMLElement[], name: string): HTMLElement => {
    const found = items.find(element => element.textContent === name);
    if (!found) {
        throw new Error(`No menu item ${name}.`);
    }
    return found;
};

const clickItem = (items: HTMLElement[], name: string): void => {
    fireEvent.click(within(itemNamed(items, name)).getByText(name));
};

const describedReason = (element: HTMLElement): string | null => {
    const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
};

const tagClass = (text: string): string => {
    const tag = screen.getByText(text).closest("[class*='bg-']");
    return tag?.className ?? "";
};

const rowOf = (version: number): HTMLElement => {
    const title = screen.getByText(`Revision ${version}`).parentElement;
    if (!title) {
        throw new Error(`No row for revision ${version}.`);
    }
    return title;
};

describe("RevisionsDrawer", () => {
    it("lists the revisions with their tags and saved text", async () => {
        await setup();

        expect(screen.getByText("Revision 3")).toBeTruthy();
        expect(screen.getByText("Revision 2")).toBeTruthy();
        expect(screen.getByText("Revision 1")).toBeTruthy();
        expect(screen.getAllByText("Live")).toHaveLength(1);
        expect(screen.getAllByText("Current")).toHaveLength(1);
        expect(screen.getAllByText("Draft")).toHaveLength(1);
        expect(screen.getAllByText("Unpublished")).toHaveLength(1);
        expect(tagClass("Live")).toContain("bg-success");
        expect(tagClass("Unpublished")).toContain("bg-neutral-light");
        expect(tagClass("Draft")).toContain("bg-neutral-muted");
        expect(tagClass("Current")).toContain("border-sm");
        expect(
            screen.getAllByText(
                (_, element) =>
                    element?.children.length === 1 &&
                    /^Ana Horvat · /.test(element.textContent ?? "")
            )
        ).toHaveLength(2);
    });

    it("reads a sync-written revision as synced from the source language", async () => {
        await setup({
            host: { sourceLanguageLabel: "English" },
            items: [{ ...item(3, "draft", true), bySync: true }, item(2, "published", true)]
        });

        expect(
            screen.getAllByText(
                (_, element) =>
                    element?.children.length === 1 &&
                    /^Synced from English · /.test(element.textContent ?? "")
            )
        ).toHaveLength(1);
        expect(
            screen.getAllByText(
                (_, element) =>
                    element?.children.length === 1 &&
                    /^Ana Horvat · /.test(element.textContent ?? "")
            )
        ).toHaveLength(1);
    });

    it("offers Unpublish and a disabled Delete with its reason on the published row", async () => {
        const { unpublish } = await setup();

        const items = await openMenu(2);
        expect(items.map(element => element.textContent)).toEqual([
            "Open",
            "Unpublish",
            "Delete revision"
        ]);
        expect(describedReason(itemNamed(items, "Delete revision"))).toBe(
            "The live revision can't be deleted."
        );
        clickItem(items, "Unpublish");
        expect(unpublish).toHaveBeenCalledTimes(1);
    });

    it("disables Delete on the current revision with its reason", async () => {
        await setup();

        const items = await openMenu(3);
        expect(describedReason(itemNamed(items, "Delete revision"))).toBe(
            "You're editing this revision."
        );
    });

    it("tags the viewed revision Current instead of the latest", async () => {
        await setup({
            host: { viewingRevision: { id: "main#0001", version: 1, status: "unpublished" } }
        });

        expect(within(rowOf(1)).getByText("Current")).toBeTruthy();
        expect(within(rowOf(3)).queryByText("Current")).toBeNull();
        const items = await openMenu(1);
        expect(describedReason(itemNamed(items, "Delete revision"))).toBe(
            "You're editing this revision."
        );
    });

    it("offers no rollback on the current revision", async () => {
        await setup();

        const items = await openMenu(3);
        expect(items.map(element => element.textContent)).toEqual(["Open", "Delete revision"]);
    });

    it("offers Open, Roll back to this revision and Delete revision on an older revision", async () => {
        await setup();

        const items = await openMenu(1);
        expect(items.map(element => element.textContent)).toEqual([
            "Open",
            "Roll back to this revision",
            "Delete revision"
        ]);
    });

    it("opens an older revision with `revision` and the latest without", async () => {
        const { goToRoute } = await setup();

        clickItem(await openMenu(1), "Open");
        expect(goToRoute).toHaveBeenLastCalledWith(Routes.Editor, {
            menuId: "main",
            revision: "main#0001"
        });
    });

    it("opens the latest revision without `revision`", async () => {
        const { goToRoute } = await setup();

        clickItem(await openMenu(3), "Open");
        expect(goToRoute).toHaveBeenLastCalledWith(Routes.Editor, { menuId: "main" });
    });

    it("offers the latest revision's rollback enabled while an older one is open", async () => {
        const { publishRevision } = await setup({
            host: {
                viewingRevision: { id: "main#0001", version: 1, status: "unpublished" },
                publishDisabledReason: "Open the latest revision to publish."
            }
        });

        const items = await openMenu(3);
        const publish = itemNamed(items, "Publish this revision");
        expect(publish.getAttribute("aria-disabled")).not.toBe("true");
        expect(publish.hasAttribute("data-disabled")).toBe(false);
        expect(describedReason(publish)).toBeNull();
        clickItem(items, "Publish this revision");
        expect(publishRevision).toHaveBeenCalledWith("main#0003", 3);
    });

    it("offers Publish this revision on the latest revision while an older one is open", async () => {
        const { publishRevision } = await setup({
            host: { viewingRevision: { id: "main#0001", version: 1, status: "unpublished" } }
        });

        const items = await openMenu(3);
        expect(items.map(element => element.textContent)).toEqual([
            "Open",
            "Publish this revision",
            "Delete revision"
        ]);
        clickItem(items, "Publish this revision");
        expect(publishRevision).toHaveBeenCalledWith("main#0003", 3);
    });

    it("offers no publish or rollback on an older revision that was never live", async () => {
        await setup({
            host: { publishedRevisionId: "main#0001" },
            items: [item(3, "draft", true), item(2, "draft", true), item(1, "published", true)]
        });

        const items = await openMenu(2);
        expect(items.map(element => element.textContent)).toEqual(["Open", "Delete revision"]);
    });

    it("publishes a revision through the editor", async () => {
        const { publishRevision } = await setup();

        clickItem(await openMenu(1), "Roll back to this revision");
        expect(publishRevision).toHaveBeenCalledWith("main#0001", 1);
    });

    it("confirms before deleting a revision", async () => {
        const { deleteRevision, goToRoute } = await setup();

        clickItem(await openMenu(1), "Delete revision");
        const dialog = await screen.findByRole("dialog", { name: "Delete revision 1?" });
        expect(deleteRevision).not.toHaveBeenCalled();
        expect(within(dialog).getByText("This can't be undone.")).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete revision" }));

        expect(deleteRevision).toHaveBeenCalledWith("main#0001");
        expect(goToRoute).not.toHaveBeenCalled();
    });

    it("shows a failed delete as an alert and stays on the editor", async () => {
        const { deleteRevision, goToRoute } = await setup({
            deleteError: "Revision 1 could not be deleted."
        });

        clickItem(await openMenu(1), "Delete revision");
        const dialog = await screen.findByRole("dialog", { name: "Delete revision 1?" });
        fireEvent.click(within(dialog).getByRole("button", { name: "Delete revision" }));

        expect(await screen.findByText("Revision 1 could not be deleted.")).toBeTruthy();
        expect(deleteRevision).toHaveBeenCalledWith("main#0001");
        expect(screen.queryByRole("dialog", { name: "Delete revision 1?" })).toBeNull();
        expect(goToRoute).not.toHaveBeenCalled();
    });

    it("shows an error as an alert", async () => {
        await setup({ listError: new DomainError({ message: "Revisions failed." }) });

        expect(await screen.findByText("Revisions failed.")).toBeTruthy();
    });
});
