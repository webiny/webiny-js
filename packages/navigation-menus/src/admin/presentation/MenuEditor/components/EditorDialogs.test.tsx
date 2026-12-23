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
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { UnsavedEdits } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";
import { MenuEditorPresenter as Abstraction } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/MenuEditorPresenter.js";
import { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/MenuSettingsPresenter.js";
import { MoveInCopyPreference } from "~/admin/presentation/MenuEditor/MoveInCopyPreference.js";
import { EditorDialogs } from "./EditorDialogs.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/category.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    tree?: EditorNode[];
    /** A German copy of "main" using `publish` sync mode, published. */
    copy?: boolean;
    /** The latest revision is published; defaults to `copy`. */
    published?: boolean;
    build?: MenuBuildStatus;
}

interface ISetup {
    presenter: Abstraction.Interface;
    notifier: EditorNotifier;
    getMenu: ReturnType<typeof vi.fn>;
    updateMenu: ReturnType<typeof vi.fn>;
    publishMenu: ReturnType<typeof vi.fn>;
    unpublishMenu: ReturnType<typeof vi.fn>;
    rebuildMenu: ReturnType<typeof vi.fn>;
    storage: Map<string, unknown>;
}

const node = (
    id: string,
    title: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children,
    ...extra
});

const createTree = (): EditorNode[] => [
    node("about", "About", [node("company", "Company")]),
    node("contact", "Contact"),
    node("legal", "Legal", [], { type: "external", data: { url: "https://example.com/legal" } })
];

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "external",
        label: "External link",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "testList",
        label: "Test list",
        group: null,
        languageAware: true,
        expands: true,
        overridableSettings: []
    }
];

const CONFIGS: NodeTypeConfig[] = [
    { type: "group", linkless: true, description: "Holds other nodes." },
    {
        type: "external",
        icon: <span data-testid={"external-icon"} />,
        description: "Links to another website.",
        defaultData: () => ({ url: "" })
    }
];

const LANGUAGES = [
    { id: "1", code: "en-US", name: "English (US)" },
    { id: "2", code: "de-DE", name: "Deutsch (de-DE)" }
];

const SAVED_ON = "2026-12-04T10:00:00.000Z";

const createDetails = (tree: EditorNode[], copy: boolean, published: boolean): MenuDetails => {
    const menuId = copy ? "main-de" : "main";
    const publishedRevisionId = published ? `${menuId}#0002` : null;
    return {
        menu: {
            id: `${menuId}#0002`,
            menuId,
            version: 2,
            status: copy ? "published" : "draft",
            locked: false,
            title: "Main menu",
            language: copy ? "de-DE" : "en-US",
            tree,
            settings: {},
            savedOn: SAVED_ON,
            savedBy: null
        },
        group: {
            groupId: "group-main",
            rootMenuId: "main",
            slug: "main",
            duplicating: false,
            slugLocked: false
        },
        record: {
            menuId,
            groupId: "group-main",
            source: copy ? "main" : null,
            syncMode: copy ? "publish" : null
        },
        publishedRevisionId,
        token: {
            systemStamp: null,
            savedOn: SAVED_ON,
            latestRevisionId: `${menuId}#0002`,
            publishedRevisionId
        }
    };
};

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [
        { menuId: "main", language: "en-US", builtAt: null, error: null },
        { menuId: "main-de", language: "de-DE", builtAt: null, error: null }
    ],
    nodeIssues: {},
    targetTitles: {}
};

const staleError = (data: Record<string, unknown>): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/Stale",
        message: "The navigation menu was changed in the meantime.",
        data
    });

const setup = async (options: ISetupOptions = {}): Promise<ISetup> => {
    const container = new Container();
    const copy = options.copy ?? false;
    const details = createDetails(options.tree ?? createTree(), copy, options.published ?? copy);
    const getMenu = vi.fn(async () => Result.ok(details));
    const updateMenu = vi.fn();
    const publishMenu = vi.fn();
    const unpublishMenu = vi.fn(async () =>
        Result.ok({ menu: details.menu, token: details.token, syncModeChanged: null })
    );
    const rebuildMenu = vi.fn(async () => Result.ok(true));
    const storage = new Map<string, unknown>();

    container.registerInstance(GetMenuUseCase, {
        execute: getMenu
    } as unknown as GetMenuUseCase.Interface);
    container.registerInstance(ListNodeTypesUseCase, {
        execute: vi.fn(async () => Result.ok(NODE_TYPES))
    } as unknown as ListNodeTypesUseCase.Interface);
    container.registerInstance(ListNodeFieldsUseCase, {
        execute: vi.fn(async () => Result.ok({ fields: [], layout: [] }))
    } as unknown as ListNodeFieldsUseCase.Interface);
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: vi.fn(async () => Result.ok({ rootMenuId: "main", copies: [] }))
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(GetMenuBuildStatusUseCase, {
        execute: vi.fn(async () => Result.ok(options.build ?? BUILD))
    } as unknown as GetMenuBuildStatusUseCase.Interface);
    container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () => Result.ok(LANGUAGES))
    } as unknown as ListLanguagesUseCase.Interface);
    container.registerInstance(UpdateMenuUseCase, {
        execute: updateMenu
    } as unknown as UpdateMenuUseCase.Interface);
    container.registerInstance(PublishMenuUseCase, {
        execute: publishMenu
    } as unknown as PublishMenuUseCase.Interface);
    container.registerInstance(UnpublishMenuUseCase, {
        execute: unpublishMenu
    } as unknown as UnpublishMenuUseCase.Interface);
    container.registerInstance(DeleteMenuRevisionUseCase, {
        execute: vi.fn()
    } as unknown as DeleteMenuRevisionUseCase.Interface);
    container.registerInstance(ListMenuRevisionsUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as ListMenuRevisionsUseCase.Interface);
    container.registerInstance(RebuildMenuUseCase, {
        execute: rebuildMenu
    } as unknown as RebuildMenuUseCase.Interface);
    container.registerInstance(StopMenuBuildUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as StopMenuBuildUseCase.Interface);
    container.registerInstance(PreviewListNodesUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as PreviewListNodesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => true),
        canCreate: vi.fn(() => true),
        canPublish: vi.fn(() => true),
        canUnpublish: vi.fn(() => true),
        canDelete: vi.fn(() => true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.registerInstance(LocalStorage, {
        get: vi.fn((key: string) => storage.get(key)),
        set: vi.fn((key: string, value: unknown) => {
            storage.set(key, value);
        }),
        remove: vi.fn((key: string) => {
            storage.delete(key);
        }),
        clear: vi.fn(() => storage.clear()),
        keys: vi.fn(() => [...storage.keys()])
    } as unknown as LocalStorage.Interface);
    container.registerInstance(FormModelFactory, createTestFormModelFactory());
    container.register(MenuBuildMessages).inSingletonScope();
    container.register(BuildStatusPresenter);
    container.register(RevisionsPresenter);
    container.register(GeneratedRowsPresenter);
    container.register(NodeFormPresenter);
    container.register(ListPreviewPresenter);
    container.registerInstance(LoadMenuSettingsUseCase, {
        execute: vi.fn(async () => Result.ok({ levels: [], fields: [] }))
    } as unknown as LoadMenuSettingsUseCase.Interface);
    container.register(MenuSettingsPresenter);
    registerLanguageCopiesFakes(container);
    registerCopyEditorFakes(container);
    container.register(LanguageCopiesPresenter);
    registerIdentifierFakes(container);
    container.register(DuplicateMenuPresenter);
    PendingRevisionIssuesFeature.register(container);
    container.register(MenuEditorPresenter);

    const presenter = container.resolve(Abstraction);
    const notifier: EditorNotifier = {
        success: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
        errorWithAction: vi.fn(),
        infoWithAction: vi.fn(),
        copyText: vi.fn(async () => undefined)
    };
    presenter.setNotifier(notifier);
    presenter.setNodeTypeConfigs(CONFIGS);
    await presenter.load({ menuId: details.menu.menuId, revision: null });

    render(
        <AdminUiProvider>
            <EditorDialogs presenter={presenter} />
        </AdminUiProvider>
    );
    return {
        presenter,
        notifier,
        getMenu,
        updateMenu,
        publishMenu,
        unpublishMenu,
        rebuildMenu,
        storage
    };
};

const dialog = (): HTMLElement => screen.getByRole("dialog");

const button = (name: string): HTMLElement => screen.getByRole("button", { name });

/** The type's title; its icon repeats the label for assistive technology. */
const typeItem = (view: ReturnType<typeof within>, label: string): HTMLElement =>
    view.getByText(label, { selector: "div" });

const listNodes = (count: number): EditorNode[] =>
    Array.from({ length: count }, (_, index) =>
        node(`list-${index}`, `List ${index}`, [], { type: "testList" })
    );

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

describe("EditorDialogs", () => {
    afterEach(cleanup);

    it("renders nothing without a dialog", async () => {
        await setup();
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    describe("Add node", () => {
        it("lists every server type in its group with icon, label and description", async () => {
            const { presenter } = await setup();
            act(() => presenter.openAddNode("about"));

            const view = within(await screen.findByRole("dialog"));
            expect(view.getByText("Add node")).toBeTruthy();
            expect(view.getByText("Child of About")).toBeTruthy();
            expect(view.getByPlaceholderText("Search 3 types")).toBeTruthy();
            expect(view.getByText("Basic")).toBeTruthy();
            expect(view.getByText("Other apps")).toBeTruthy();
            expect(view.getByText("Holds other nodes.")).toBeTruthy();
            expect(view.getByText("Links to another website.")).toBeTruthy();
            expect(view.getByTestId("external-icon")).toBeTruthy();
            // "Basic" comes before "Other apps"; the unregistered list type has no description.
            expect(
                view.getByText("Basic").compareDocumentPosition(view.getByText("Other apps")) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy();
            const listItem = typeItem(view, "Test list").parentElement;
            expect(listItem?.textContent).toBe("Test list");
        });

        it("narrows the list by the search and adds the clicked type", async () => {
            const { presenter } = await setup();
            act(() => presenter.openAddNode(null));
            const view = within(await screen.findByRole("dialog"));
            expect(view.getByText("Top level")).toBeTruthy();

            fireEvent.change(view.getByPlaceholderText("Search 3 types"), {
                target: { value: "ext" }
            });
            expect(view.queryByText("Group", { selector: "div" })).toBeNull();
            expect(view.queryByText("Test list", { selector: "div" })).toBeNull();
            expect(view.queryByText("Other apps")).toBeNull();

            fireEvent.click(typeItem(view, "External link"));
            expect(presenter.vm.dialog).toBeNull();
            const added = presenter.vm.tree[presenter.vm.tree.length - 1];
            expect(added.type).toBe("external");
            expect(presenter.vm.selectedId).toBe(added.id);
            await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        });

        it("turns off list types at the list node limit", async () => {
            const { presenter } = await setup({ tree: listNodes(MAX_LIST_NODES) });
            act(() => presenter.openAddNode(null));
            const view = within(await screen.findByRole("dialog"));

            expect(
                view.getByText(
                    "Unavailable: this menu has 20 of 20 list nodes. Remove one to add another."
                )
            ).toBeTruthy();
            expect(view.getAllByText("Turned off").length).toBeGreaterThan(0);

            fireEvent.click(typeItem(view, "Test list"));
            expect(presenter.vm.dialog?.kind).toBe("addNode");
            expect(presenter.vm.tree).toHaveLength(MAX_LIST_NODES);
        });
    });

    describe("rejected action", () => {
        it("lists 3 unsaved edits, copies them and reloads; Escape does not close it", async () => {
            const { presenter, notifier, updateMenu, getMenu } = await setup();
            act(() => {
                presenter.deleteNode("contact");
                presenter.deleteNode("legal");
                presenter.deleteNode("company");
            });
            updateMenu.mockResolvedValueOnce(
                Result.fail(staleError({ cause: "editor", savedBy: "Jane Doe", savedOn: SAVED_ON }))
            );
            await act(async () => {
                await presenter.save();
            });

            const view = within(await screen.findByRole("dialog"));
            expect(view.getByText("Your changes weren't saved")).toBeTruthy();
            expect(
                view
                    .getByText(/Jane Doe saved this menu/)
                    .textContent?.endsWith(
                        ". Reload to see the current version. Your unsaved edits are listed below so you can redo them."
                    )
            ).toBeTruthy();
            expect(view.getAllByText("Unsaved")).toHaveLength(3);
            expect(view.queryByRole("button", { name: "Close" })).toBeNull();

            fireEvent.keyDown(dialog(), { key: "Escape" });
            expect(screen.getByRole("dialog")).toBeTruthy();
            expect(presenter.vm.dialog?.kind).toBe("stale");

            const edits = presenter.vm.dialog?.kind === "stale" ? presenter.vm.dialog.edits : [];
            expect(edits).toHaveLength(3);
            await act(async () => {
                fireEvent.click(button("Copy my edits"));
            });
            expect(notifier.copyText).toHaveBeenCalledWith(UnsavedEdits.asText(edits));
            expect(presenter.vm.dialog?.kind).toBe("stale");

            const loads = getMenu.mock.calls.length;
            await act(async () => {
                fireEvent.click(button("Reload menu"));
            });
            await waitFor(() => expect(presenter.vm.dialog).toBeNull());
            expect(getMenu.mock.calls.length).toBe(loads + 1);
        });

        it("without edits shows 'This menu changed', no list, Cancel and 'Reload menu'", async () => {
            const { presenter, publishMenu } = await setup();
            publishMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));
            await act(async () => {
                await presenter.publish();
            });

            const view = within(await screen.findByRole("dialog"));
            expect(view.getByText("This menu changed")).toBeTruthy();
            expect(
                view.getByText(
                    "This menu was published or unpublished after you opened it. Reload to see the current version, then try again."
                )
            ).toBeTruthy();
            expect(view.queryByText("Unsaved")).toBeNull();
            expect(view.queryByRole("button", { name: "Copy my edits" })).toBeNull();
            expect(view.getByRole("button", { name: "Cancel" })).toBeTruthy();
            expect(view.getByRole("button", { name: "Reload menu" })).toBeTruthy();
        });

        it("without edits Cancel and Escape close it, then the owed quiet reload runs", async () => {
            const { presenter, publishMenu, getMenu } = await setup();
            publishMenu.mockResolvedValue(Result.fail(staleError({ cause: "publish" })));
            await act(async () => {
                await presenter.publish();
            });
            await screen.findByRole("dialog");
            const tree = presenter.vm.tree;
            const loads = getMenu.mock.calls.length;

            await act(async () => {
                fireEvent.click(button("Cancel"));
            });
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.tree).toEqual(tree);
            // The refused publish took its building mark back while the dialog was open.
            expect(getMenu.mock.calls.length).toBe(loads + 1);

            await act(async () => {
                await presenter.publish();
            });
            await screen.findByRole("dialog");
            fireEvent.keyDown(dialog(), { key: "Escape" });
            await waitFor(() => expect(presenter.vm.dialog).toBeNull());
            expect(getMenu.mock.calls.length).toBe(loads + 2);
        });

        it("with 1 edit shows the same ending", async () => {
            const { presenter, updateMenu } = await setup();
            act(() => presenter.deleteNode("contact"));
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));
            await act(async () => {
                await presenter.save();
            });

            const view = within(await screen.findByRole("dialog"));
            expect(
                view.getByText(
                    "This menu was published or unpublished after you opened it. Reload to see the current version. Your unsaved edits are listed below so you can redo them."
                )
            ).toBeTruthy();
            expect(view.getAllByText("Unsaved")).toHaveLength(1);
        });
    });

    it("deletes a node with children after the confirmation", async () => {
        const { presenter } = await setup();
        act(() => presenter.deleteNode("about"));

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Delete About?")).toBeTruthy();
        expect(view.getByText("It has 1 nodes under it. They are deleted too.")).toBeTruthy();
        fireEvent.click(button("Delete"));
        expect(presenter.vm.tree.map(item => item.id)).toEqual(["contact", "legal"]);
        expect(presenter.vm.dialog).toBeNull();
    });

    it("cancels a dialog through 'Cancel'", async () => {
        const { presenter } = await setup();
        act(() => presenter.deleteNode("about"));
        await screen.findByRole("dialog");
        fireEvent.click(button("Cancel"));
        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.tree).toHaveLength(3);
    });

    it("moves a synced node of a copy with 'Don't ask again'", async () => {
        const { presenter, storage } = await setup({
            copy: true,
            tree: [
                node("a", "Start", [], { sourceNodeId: "src-a" }),
                node("b", "Shop", [], { sourceNodeId: "src-b" })
            ]
        });
        act(() => {
            presenter.moveNodeTo("a", { parentId: null, index: 1 });
        });

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Move a node from English (US)?")).toBeTruthy();
        expect(
            view.getByText(
                "This node came from the English (US) original. The next sync puts it back where English (US) has it. Nodes you added in this copy keep their place."
            )
        ).toBeTruthy();
        fireEvent.click(view.getByRole("checkbox"));
        fireEvent.click(button("Move anyway"));

        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.tree.map(item => item.id)).toEqual(["b", "a"]);
        const storageKey = MoveInCopyPreference.storageKey("main-de");
        expect(storage.get(storageKey)).toBe("1");
    });

    it("confirms the unpublish of a copy that switches to Draft in one dialog", async () => {
        const { presenter, unpublishMenu, notifier } = await setup({ copy: true });
        await act(async () => {
            await presenter.unpublish();
        });

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Unpublish Main menu?")).toBeTruthy();
        expect(
            view.getByText("The menu is removed from the website. Its sync mode switches to Draft.")
        ).toBeTruthy();
        expect(view.getByRole("button", { name: "Cancel" })).toBeTruthy();
        await act(async () => {
            fireEvent.click(button("Unpublish"));
        });
        expect(unpublishMenu).toHaveBeenCalledTimes(1);
        expect(presenter.vm.dialog).toBeNull();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(notifier.success).toHaveBeenCalledWith("Main menu unpublished.");
    });

    it("cancels the unpublish of an original without a write", async () => {
        const { presenter, unpublishMenu } = await setup({ published: true });
        await act(async () => {
            await presenter.unpublish();
        });

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Unpublish Main menu?")).toBeTruthy();
        expect(view.getByText("The menu is removed from the website.")).toBeTruthy();
        expect(view.getByRole("button", { name: "Unpublish" })).toBeTruthy();
        fireEvent.click(button("Cancel"));
        expect(presenter.vm.dialog).toBeNull();
        expect(unpublishMenu).not.toHaveBeenCalled();
    });

    it("changes a node's type after the confirmation", async () => {
        const { presenter } = await setup();
        act(() => {
            presenter.changeNodeType("legal", "group");
        });

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Change to Group?")).toBeTruthy();
        expect(view.getByText("Its External link settings are cleared.")).toBeTruthy();
        fireEvent.click(button("Change type"));
        expect(presenter.vm.tree[2].type).toBe("group");
        expect(presenter.vm.dialog).toBeNull();
    });

    it("lists the build per language and rebuilds the menu", async () => {
        const { presenter, rebuildMenu } = await setup({
            published: true,
            build: {
                ...BUILD,
                languages: [
                    {
                        menuId: "main",
                        language: "en-US",
                        builtAt: "2026-12-04T09:00:00.000Z",
                        error: null
                    },
                    {
                        menuId: "main-de",
                        language: "de-DE",
                        builtAt: null,
                        error: { message: "Page not found.", at: "2026-12-04T09:00:00.000Z" }
                    }
                ]
            }
        });
        act(() => presenter.build.openDetails());

        const view = within(await screen.findByRole("dialog"));
        expect(view.getByText("Build details")).toBeTruthy();
        expect(view.getByText("English (US)")).toBeTruthy();
        expect(view.getByText(/^Live · built/)).toBeTruthy();
        expect(view.getByText("Live")).toBeTruthy();
        expect(view.getByText("Deutsch (de-DE)")).toBeTruthy();
        expect(
            view.getByText("Failed: Page not found. The previous version stays live.")
        ).toBeTruthy();
        expect(view.getByText("Failed")).toBeTruthy();
        expect(
            view.getByText(
                "Rebuild runs the whole menu: it retries Deutsch (de-DE) and rebuilds the live languages."
            )
        ).toBeTruthy();

        await act(async () => {
            fireEvent.click(button("Rebuild menu"));
        });
        expect(rebuildMenu).toHaveBeenCalledWith("main");
        expect(presenter.build.vm.detailsOpen).toBe(false);
    });

    it("disables Rebuild menu with nothing published and describes why", async () => {
        const { presenter, rebuildMenu } = await setup();
        act(() => presenter.build.openDetails());

        const view = within(await screen.findByRole("dialog"));
        const rebuild = view.getByRole<HTMLButtonElement>("button", { name: "Rebuild menu" });
        expect(rebuild.disabled).toBe(true);
        const describedBy = rebuild.closest("[aria-describedby]")?.getAttribute("aria-describedby");
        expect(describedBy ? document.getElementById(describedBy)?.textContent : null).toBe(
            "Publish the menu first."
        );
        fireEvent.click(rebuild);
        expect(rebuildMenu).not.toHaveBeenCalled();
    });
});
