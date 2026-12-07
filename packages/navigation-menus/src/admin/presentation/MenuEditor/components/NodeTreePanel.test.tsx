// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { MenuEditorPresenter as Abstraction } from "../abstractions.js";
import { MenuEditorPresenter } from "../MenuEditorPresenter.js";
import { BuildStatusPresenter } from "../BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "../Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "../GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "../NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "../ListPreview/ListPreviewPresenter.js";
import { NodeTreePanel } from "./NodeTreePanel.js";

/* No SVG transform in the test runner. */
vi.mock("@webiny/icons/category.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_horiz.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/drag_indicator.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_left.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/schedule.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/language.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_vert.svg", () => ({ ReactComponent: () => null }));

interface IGeneralIssuesState {
    generalIssues: string[];
}

interface ISetupOptions {
    tree?: EditorNode[];
    canEdit?: boolean;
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

/** About(Company(PLC partners)), News (a list), Legacy (unknown type, one child), Contact. */
const createTree = (): EditorNode[] => [
    node("about", "About", [
        node("company", "Company", [
            node("plc", "PLC partners", [], {
                type: "external",
                data: { url: "https://partners.example.com" }
            })
        ])
    ]),
    node("news", "News", [], { type: "testList" }),
    node("legacy", "Legacy", [node("old", "Old")], { type: "removedType" }),
    node("contact", "", [], { type: "external", needsTranslation: true })
];

const NODE_TYPES: NodeTypeInfo[] = [
    { type: "group", label: "Group", group: "Basic", languageAware: false, expands: false },
    {
        type: "external",
        label: "External link",
        group: "Basic",
        languageAware: false,
        expands: false
    },
    { type: "testList", label: "Test list", group: null, languageAware: true, expands: true }
];

const CONFIGS: NodeTypeConfig[] = [
    { type: "group", linkless: true },
    {
        type: "external",
        icon: <span data-testid={"external-icon"} />,
        defaultData: () => ({ url: "" })
    }
];

const PREVIEW: ListNodePreview[] = [
    {
        nodeId: "news",
        nodes: Array.from({ length: 12 }, (_, index) => ({
            key: `article-${index + 1}`,
            title: `Article ${index + 1}`,
            url: `/news/article-${index + 1}`,
            reason: null
        })),
        totalCount: 12,
        queryError: null,
        issues: []
    }
];

const createDetails = (tree: EditorNode[]): MenuDetails => ({
    menu: {
        id: "main#0002",
        menuId: "main",
        version: 2,
        status: "draft",
        locked: false,
        title: "Main menu",
        language: "en-US",
        tree,
        savedOn: "2026-12-04T10:00:00.000Z",
        savedBy: null
    },
    group: { groupId: "group-main", rootMenuId: "main", slug: "main", duplicating: false },
    record: { menuId: "main", groupId: "group-main", source: null, syncMode: null },
    publishedRevisionId: null,
    token: {
        systemStamp: null,
        savedOn: "2026-12-04T10:00:00.000Z",
        latestRevisionId: "main#0002",
        publishedRevisionId: null
    }
});

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {}
};

const createPresenter = async (options: ISetupOptions = {}): Promise<Abstraction.Interface> => {
    const container = new Container();
    const details = createDetails(options.tree ?? createTree());
    const canEdit = options.canEdit ?? true;
    container.registerInstance(GetMenuUseCase, {
        execute: vi.fn(async () => Result.ok(details))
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
        execute: vi.fn(async () => Result.ok(BUILD))
    } as unknown as GetMenuBuildStatusUseCase.Interface);
    container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () => Result.ok([{ id: "1", code: "en-US", name: "English (US)" }]))
    } as unknown as ListLanguagesUseCase.Interface);
    container.registerInstance(UpdateMenuUseCase, {
        execute: vi.fn()
    } as unknown as UpdateMenuUseCase.Interface);
    container.registerInstance(PublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as PublishMenuUseCase.Interface);
    container.registerInstance(UnpublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as UnpublishMenuUseCase.Interface);
    container.registerInstance(DeleteMenuRevisionUseCase, {
        execute: vi.fn()
    } as unknown as DeleteMenuRevisionUseCase.Interface);
    container.registerInstance(ListMenuRevisionsUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as ListMenuRevisionsUseCase.Interface);
    container.registerInstance(RebuildMenuUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as RebuildMenuUseCase.Interface);
    container.registerInstance(StopMenuBuildUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as StopMenuBuildUseCase.Interface);
    container.registerInstance(PreviewListNodesUseCase, {
        execute: vi.fn(async () => Result.ok(PREVIEW))
    } as unknown as PreviewListNodesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canEdit: vi.fn(() => canEdit),
        canPublish: vi.fn(() => true),
        canUnpublish: vi.fn(() => true),
        canDelete: vi.fn(() => true)
    } as unknown as NavigationMenuPermissions.Interface);
    container.registerInstance(LocalStorage, {
        get: vi.fn(() => undefined),
        set: vi.fn(),
        remove: vi.fn(),
        clear: vi.fn(),
        keys: vi.fn(() => [])
    } as unknown as LocalStorage.Interface);
    container.registerInstance(FormModelFactory, createTestFormModelFactory());
    container.register(MenuBuildMessages).inSingletonScope();
    container.register(BuildStatusPresenter);
    container.register(RevisionsPresenter);
    container.register(GeneratedRowsPresenter);
    container.register(NodeFormPresenter);
    container.register(ListPreviewPresenter);
    container.register(MenuEditorPresenter);
    const presenter = container.resolve(Abstraction);
    presenter.setNodeTypeConfigs(CONFIGS);
    await presenter.load({ menuId: "main", revision: null });
    return presenter;
};

const renderPanel = async (options: ISetupOptions = {}): Promise<Abstraction.Interface> => {
    const presenter = await createPresenter(options);
    render(
        <AdminUiProvider>
            <NodeTreePanel presenter={presenter} />
        </AdminUiProvider>
    );
    return presenter;
};

/** Text → `Tree.Item.Content` → the row's `Tree.Item`. */
const rowOf = (text: string): HTMLElement => {
    const row = screen.getByText(text).parentElement?.parentElement;
    if (!row) {
        throw new Error(`No row for "${text}".`);
    }
    return row;
};

const treeArea = (): HTMLElement => screen.getByRole("group", { name: "Main menu nodes" });

/** A keydown on the tree wrapper itself; returns the event to read `defaultPrevented`. */
const pressOnTree = (key: string, shiftKey = false): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
    act(() => {
        treeArea().dispatchEvent(event);
    });
    return event;
};

const dragHandles = (): HTMLElement[] => screen.queryAllByText("Drag to reorder");

const openNodeActions = async (): Promise<HTMLElement[]> => {
    fireEvent.keyDown(screen.getByRole("button", { name: "Node actions" }), { key: "Enter" });
    await screen.findByRole("menu");
    return screen.getAllByRole("menuitem");
};

const menuItem = (items: HTMLElement[], text: string): HTMLElement => {
    const item = items.find(element => element.textContent === text);
    if (!item) {
        throw new Error(`No menu item "${text}".`);
    }
    return item;
};

/** admin-ui puts the item's `onClick` on its inner content. */
const clickMenuItem = (items: HTMLElement[], text: string): void => {
    fireEvent.click(within(menuItem(items, text)).getByText(text));
};

const topLevelIds = (presenter: Abstraction.Interface): string[] =>
    presenter.vm.tree.map(item => item.id);

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
});

describe("NodeTreePanel", () => {
    afterEach(cleanup);

    it("renders the rows in tree order with icons, tags and the unknown type text", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about", "company", "legacy"]));

        await screen.findByText("7 nodes · 12 generated");
        const titles = ["About", "Company", "PLC partners", "News", "Legacy", "Old"];
        const positions = titles.map(title => screen.getByText(title));
        for (let index = 1; index < positions.length; index++) {
            expect(
                positions[index - 1].compareDocumentPosition(positions[index]) &
                    Node.DOCUMENT_POSITION_FOLLOWING
            ).toBeTruthy();
        }
        // The registration icon, else the generic one labelled with the type.
        expect(within(rowOf("PLC partners")).getByTestId("external-icon")).toBeTruthy();
        expect(within(rowOf("About")).getByText("Group")).toBeTruthy();
        // An empty title shows the type label; the flags show as tags.
        expect(
            screen
                .getAllByText("External link")
                .some(element => element.classList.contains("text-neutral-strong"))
        ).toBe(true);
        expect(screen.getByText("Needs translation")).toBeTruthy();
        expect(within(rowOf("Legacy")).getByText("Unknown type")).toBeTruthy();
        expect(
            within(rowOf("Legacy")).getByText("Hidden on the website with its 1 children")
        ).toBeTruthy();
    });

    it("renders generated rows without drag handle and with the Generated tag", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["news"]));

        await screen.findByText("Article 1");
        const article = rowOf("Article 1");
        expect(within(article).getByText("Generated")).toBeTruthy();
        expect(within(article).queryByText("Drag to reorder")).toBeNull();
        expect(within(rowOf("News")).getByText("Drag to reorder")).toBeTruthy();
        expect(screen.queryByText("Article 6")).toBeNull();
    });

    it("shows all generated rows from the Show all (12) link", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["news"]));
        const showAll = vi.spyOn(presenter.generated, "showAll");

        fireEvent.click(await screen.findByText("Show all (12)"));

        expect(showAll).toHaveBeenCalledWith("news");
        expect(await screen.findByText("Article 12")).toBeTruthy();
    });

    it("selects a clicked row and focuses the tree", async () => {
        const presenter = await renderPanel();

        fireEvent.click(screen.getByText("News"));

        expect(presenter.vm.selectedId).toBe("news");
        expect(document.activeElement).toBe(treeArea());
    });

    it("opens the add node dialog at the top level from Add node", async () => {
        const presenter = await renderPanel();

        fireEvent.click(screen.getByRole("button", { name: "Add node" }));

        expect(presenter.vm.dialog).toEqual({
            kind: "addNode",
            parentId: null,
            positionText: "Top level"
        });
    });

    it("opens the add node dialog for a child from the selected row", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("about"));

        fireEvent.click(within(rowOf("About")).getByRole("button", { name: "Add child node" }));

        expect(presenter.vm.dialog).toEqual({
            kind: "addNode",
            parentId: "about",
            positionText: "Child of About"
        });
    });

    it("runs Move down and Delete from the node actions menu", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("about"));

        clickMenuItem(await openNodeActions(), "Move down");
        expect(topLevelIds(presenter)).toEqual(["news", "about", "legacy", "contact"]);

        act(() => presenter.select("news"));
        clickMenuItem(await openNodeActions(), "Delete");
        expect(topLevelIds(presenter)).toEqual(["about", "legacy", "contact"]);
    });

    it("copies the node id from the node actions, before Delete", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        const presenter = await renderPanel();
        act(() => presenter.select("about"));

        const items = await openNodeActions();
        const texts = items.map(item => item.textContent);
        expect(texts.indexOf("Copy node id")).toBe(texts.indexOf("Delete") - 1);

        clickMenuItem(items, "Copy node id");
        expect(writeText).toHaveBeenCalledWith("about");
        expect(await screen.findByText("Node id copied")).toBeTruthy();
    });

    it("hides Add node, node actions and drag handles when read-only", async () => {
        const presenter = await renderPanel({ canEdit: false });
        act(() => presenter.select("about"));

        expect(presenter.vm.readOnly).toBe(true);
        expect(screen.queryByRole("button", { name: "Add node" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Node actions" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Add child node" })).toBeNull();
        expect(dragHandles()).toHaveLength(0);
    });

    it("filters by search, keeps ancestors and turns moves off", async () => {
        const presenter = await renderPanel();
        expect(dragHandles().length).toBeGreaterThan(0);

        fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
            target: { value: "plc" }
        });

        expect(presenter.vm.search).toBe("plc");
        expect(screen.getByText("PLC partners")).toBeTruthy();
        expect(screen.getByText("About")).toBeTruthy();
        expect(screen.getByText("Company")).toBeTruthy();
        expect(screen.queryByText("News")).toBeNull();
        expect(screen.queryByText("Legacy")).toBeNull();
        expect(dragHandles()).toHaveLength(0);
        expect(screen.getByText("Clear the search to move nodes.")).toBeTruthy();

        act(() => presenter.select("plc"));
        const items = await openNodeActions();
        for (const text of ["Move up", "Move down", "Indent", "Outdent"]) {
            expect(menuItem(items, text).hasAttribute("data-disabled")).toBe(true);
        }
        expect(menuItem(items, "Delete").hasAttribute("data-disabled")).toBe(false);
    });

    it("hides and shows generated rows with the toggle", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["news"]));
        await screen.findByText("Article 1");

        fireEvent.click(screen.getByRole("button", { name: "Hide generated nodes" }));
        expect(screen.queryByText("Article 1")).toBeNull();
        expect(screen.queryByText("Show all (12)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Show generated nodes" }));
        expect(screen.getByText("Article 1")).toBeTruthy();
    });

    it("shows the chevron only on rows with rows under them", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about", "company"]));

        await screen.findByText("PLC partners");
        expect(within(rowOf("Company")).getByText("Open / Close tree item")).toBeTruthy();
        expect(within(rowOf("PLC partners")).queryByText("Open / Close tree item")).toBeNull();
    });

    it("shows the chevron and the generated count on a collapsed list node", async () => {
        await renderPanel();

        const news = rowOf("News");
        await waitFor(() => expect(within(news).getByText("12 generated")).toBeTruthy());
        expect(within(news).getByText("Open / Close tree item")).toBeTruthy();
        expect(screen.queryByText("Article 1")).toBeNull();
    });

    it("lists a repeated general issue twice, without a key warning", async () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const presenter = await renderPanel();

        act(() => {
            runInAction(() => {
                (presenter as unknown as IGeneralIssuesState).generalIssues = [
                    "Too many nodes.",
                    "Too many nodes."
                ];
            });
        });

        expect(screen.getAllByText("Too many nodes.")).toHaveLength(2);
        const keyWarnings = consoleError.mock.calls.filter(call =>
            String(call[0]).includes("same key")
        );
        expect(keyWarnings).toEqual([]);
        consoleError.mockRestore();
    });

    it("shows the generated nodes note and the list node usage when a list node exists", async () => {
        await renderPanel();

        expect(
            screen.getByText(
                "Generated nodes can't be dragged or edited. Edit their list node to change them."
            )
        ).toBeTruthy();
        expect(screen.getByText("List nodes")).toBeTruthy();
        expect(screen.getByText("1 of 20 in this menu")).toBeTruthy();
        const bar = screen.getByRole("progressbar");
        expect(bar.getAttribute("aria-valuenow")).toBe("1");
        expect(bar.getAttribute("aria-valuemax")).toBe("20");
    });

    it("shows neither the note nor the usage without a list node", async () => {
        await renderPanel({ tree: createTree().filter(item => item.type !== "testList") });

        expect(screen.queryByText(/Generated nodes can't be dragged/)).toBeNull();
        expect(screen.queryByText("List nodes")).toBeNull();
        expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("shows the empty state for a tree without nodes", async () => {
        const presenter = await renderPanel({ tree: [] });

        expect(screen.getByText("No nodes yet")).toBeTruthy();
        expect(screen.getByText("Add the first node to build this menu.")).toBeTruthy();
        // The header button and the empty state's action.
        const buttons = screen.getAllByRole("button", { name: "Add node" });
        expect(buttons).toHaveLength(2);
        fireEvent.click(buttons[1]);
        expect(presenter.vm.dialog?.kind).toBe("addNode");
    });

    it("runs tree keys on the focused tree, not on keys from a row button", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("about"));

        fireEvent.keyDown(within(rowOf("About")).getByRole("button", { name: "Add child node" }), {
            key: "ArrowDown"
        });
        expect(presenter.vm.selectedId).toBe("about");

        const event = pressOnTree("ArrowDown");
        expect(presenter.vm.selectedId).toBe("news");
        expect(event.defaultPrevented).toBe(true);
    });

    it("lets Tab through when the selected node cannot indent or outdent", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("company"));
        const before = presenter.vm.tree;

        // The first child: no previous sibling to indent into.
        expect(pressOnTree("Tab").defaultPrevented).toBe(false);
        expect(presenter.vm.tree).toBe(before);

        act(() => presenter.select("about"));
        // A top level node has nothing to outdent from.
        expect(pressOnTree("Tab", true).defaultPrevented).toBe(false);
        expect(presenter.vm.tree).toBe(before);

        act(() => presenter.select("news"));
        expect(pressOnTree("Tab").defaultPrevented).toBe(true);
        expect(presenter.vm.tree.map(item => item.id)).toEqual(["about", "legacy", "contact"]);
    });

    it("lets ArrowDown through on the last row", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("contact"));

        expect(pressOnTree("ArrowDown").defaultPrevented).toBe(false);
        expect(presenter.vm.selectedId).toBe("contact");
    });
});
