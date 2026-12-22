// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { beforeEach } from "vitest";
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
import { runInAction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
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
import { MenuEditorPresenter as Abstraction } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/MenuEditorPresenter.js";
import { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/MenuSettingsPresenter.js";
import { NodeTreePanel } from "./NodeTreePanel.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

// No SVG transform in the test runner.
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
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));

interface IGeneralIssuesState {
    generalIssues: string[];
}

type PreviewResult = Result<ListNodePreview[], DomainError>;

interface ISetupOptions {
    tree?: EditorNode[];
    canEdit?: boolean;
    previewFails?: boolean;
    /** The open menu is a copy; the editor's copies carry its sync item. */
    copy?: boolean;
    /** Replaces the preview call; else it answers `PREVIEW` (or fails with `previewFails`). */
    previewExecute?: () => Promise<PreviewResult>;
}

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

const deferred = <T,>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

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
        settings: {},
        savedOn: "2026-12-04T10:00:00.000Z",
        savedBy: null
    },
    group: {
        groupId: "group-main",
        rootMenuId: "main",
        slug: "main",
        duplicating: false,
        slugLocked: false
    },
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
    stopReason: null,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {},
    targetTitles: {}
};

const COPY_ITEM: MenuCopyItem = {
    menuId: "main",
    title: "Main menu",
    language: "de-DE",
    status: "draft",
    syncMode: "draft",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    flags: { nodes: 4, translated: 3, needsTranslation: 1, missingTranslation: 0 },
    syncError: null
};

const createPresenter = async (options: ISetupOptions = {}): Promise<Abstraction.Interface> => {
    const container = new Container();
    const details = createDetails(options.tree ?? createTree());
    if (options.copy) {
        details.record = {
            menuId: "main",
            groupId: "group-main",
            source: "root",
            syncMode: "draft"
        };
    }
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
        execute: vi.fn(async () =>
            Result.ok({
                rootMenuId: "root",
                root: { menuId: "root", title: "Root", language: "en-US", status: "draft" },
                copies: options.copy ? [COPY_ITEM] : []
            })
        )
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
    const defaultExecute = async (): Promise<PreviewResult> =>
        options.previewFails
            ? Result.fail(new DomainError({ message: "Network down." }))
            : Result.ok(PREVIEW);
    container.registerInstance(PreviewListNodesUseCase, {
        execute: vi.fn(options.previewExecute ?? defaultExecute)
    } as unknown as PreviewListNodesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => canEdit),
        canCreate: vi.fn(() => true),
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

/** Text → (a title's scroll `span`) → `Tree.Item.Content` → the row's `Tree.Item`. */
const rowOf = (text: string): HTMLElement => {
    const row = screen.getByText(text).closest("div.truncate")?.parentElement;
    if (!row) {
        throw new Error(`No row for "${text}".`);
    }
    return row;
};

const treeArea = (): HTMLElement => screen.getByRole("group", { name: "Main menu nodes" });

/** A keydown on the tree wrapper itself; returns the event to read `defaultPrevented`. */
const pressOnTree = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", { ...init, key, bubbles: true, cancelable: true });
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

const TRIGGER = "Open / Close tree item";

/** The tree with News as an in-line list. */
const inlineNewsTree = (): EditorNode[] =>
    createTree().map(item =>
        item.id === "news" ? { ...item, expandPlacement: "inline" as const } : item
    );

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

    describe("scrolling to the selected row", () => {
        const scrolled: Element[] = [];
        const original = Element.prototype.scrollIntoView;

        beforeEach(() => {
            scrolled.length = 0;
            Element.prototype.scrollIntoView = function (this: Element) {
                scrolled.push(this);
            };
        });

        afterEach(() => {
            Element.prototype.scrollIntoView = original;
        });

        it('scrolls the row "Next flagged" selects into view', async () => {
            const presenter = await renderPanel({ copy: true });
            expect(presenter.copyEditor.vm.active).toBe(true);
            scrolled.length = 0;

            act(() => presenter.copyEditor.selectFlagged("next"));

            expect(presenter.vm.selectedId).toBe("legacy");
            expect(scrolled.map(element => element.textContent)).toEqual(["Legacy"]);
        });

        it("scrolls in a read-only copy too", async () => {
            const presenter = await renderPanel({ copy: true, canEdit: false });
            expect(presenter.vm.readOnly).toBe(true);
            scrolled.length = 0;

            act(() => presenter.copyEditor.selectFlagged("next"));

            expect(presenter.vm.selectedId).toBe("legacy");
            expect(scrolled.map(element => element.textContent)).toEqual(["Legacy"]);
        });
    });

    describe("copy editor", () => {
        /** About(Company(PLC partners, needs translation)), News (moved by sync), Contact. */
        const reviewTree = (): EditorNode[] => [
            node("about", "About", [
                node("company", "Company", [
                    node("plc", "PLC partners", [], { needsTranslation: true })
                ])
            ]),
            node("news", "News", [], { changedBySync: true, movedBySync: true }),
            node("contact", "Contact")
        ];

        const checkboxes = (): HTMLElement[] => screen.queryAllByRole("checkbox");

        const MUTED_CLASS = "text-neutral-strong";

        it("checks a row without selecting it", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });
            const before = presenter.vm.selectedId;
            // The nodes under the collapsed About have no row yet.
            expect(checkboxes()).toHaveLength(1);

            fireEvent.click(checkboxes()[0]);

            expect(presenter.copyEditor.vm.selectedIds).toEqual(["news"]);
            expect(presenter.vm.selectedId).toBe(before);
            expect(presenter.vm.selectedId).not.toBe("news");
        });

        const spacerOf = (title: string): Element | null =>
            rowOf(title).querySelector("span[aria-hidden='true'].w-md");

        it("keeps a spacer where the checkbox would be on a row that cannot be checked", async () => {
            await renderPanel({ copy: true, tree: reviewTree() });

            expect(within(rowOf("About")).queryByRole("checkbox")).toBeNull();
            expect(spacerOf("About")).not.toBeNull();
            expect(spacerOf("Contact")).not.toBeNull();
            expect(within(rowOf("News")).getByRole("checkbox")).toBeTruthy();
            expect(spacerOf("News")).toBeNull();
        });

        it("shows no spacer in a read-only copy or in an original", async () => {
            await renderPanel({ copy: true, canEdit: false, tree: reviewTree() });
            expect(spacerOf("About")).toBeNull();
            cleanup();

            await renderPanel({ tree: reviewTree() });
            expect(spacerOf("About")).toBeNull();
        });

        it("says no node matches a search that matches nothing", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });

            fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
                target: { value: "zzz" }
            });

            expect(presenter.vm.search).toBe("zzz");
            expect(screen.getByText('No nodes match "zzz".')).toBeTruthy();
            expect(screen.queryByText("About")).toBeNull();
        });

        it("says no node matches a search in an original too", async () => {
            await renderPanel({ tree: reviewTree() });

            fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
                target: { value: " zzz " }
            });

            expect(screen.getByText('No nodes match "zzz".')).toBeTruthy();
        });

        it("shows the selection bar for a checked row and clears it", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });

            fireEvent.click(checkboxes()[0]);
            expect(screen.getByText("1 selected")).toBeTruthy();
            fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));

            expect(presenter.copyEditor.vm.selectedIds).toEqual([]);
            expect(screen.queryByText("1 selected")).toBeNull();
        });

        it("dismisses Moved by sync as reviewed without selecting the row", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });
            const before = presenter.vm.selectedId;
            const row = rowOf("News");

            fireEvent.click(within(row).getByText("Mark as reviewed"));

            const news = presenter.vm.tree.find(item => item.id === "news");
            expect(news?.movedBySync).toBe(false);
            expect(news?.changedBySync).toBe(false);
            expect(presenter.vm.selectedId).toBe(before);
            expect(presenter.vm.selectedId).not.toBe("news");
        });

        it("mutes the ancestors of a flagged node under the Flagged filter", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });

            fireEvent.click(screen.getByText("Flagged"));

            expect(presenter.copyEditor.vm.filter).toBe("flagged");
            expect(screen.queryByText("Contact")).toBeNull();
            expect(screen.getByText("About").className).toContain(MUTED_CLASS);
            expect(screen.getByText("Company").className).toContain(MUTED_CLASS);
            expect(screen.getByText("PLC partners").className).not.toContain(MUTED_CLASS);
        });

        it("says no node is flagged under an empty Flagged filter", async () => {
            await renderPanel({ copy: true, tree: [node("about", "About")] });

            fireEvent.click(screen.getByText("Flagged"));

            expect(screen.getByText("No flagged nodes.")).toBeTruthy();
            expect(screen.queryByText("About")).toBeNull();
        });

        it("says no node changed under an empty Changed by sync filter", async () => {
            await renderPanel({ copy: true, tree: [node("about", "About")] });

            fireEvent.click(screen.getAllByText("Changed by sync")[0]);

            expect(screen.getByText("No nodes changed by sync.")).toBeTruthy();
        });

        it("does not say no node is flagged when the search empties the Flagged filter", async () => {
            await renderPanel({ copy: true, tree: reviewTree() });

            fireEvent.click(screen.getByText("Flagged"));
            fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
                target: { value: "nothing matches this" }
            });

            expect(screen.queryByText("No flagged nodes.")).toBeNull();
            expect(screen.queryByText("PLC partners")).toBeNull();
        });

        it("keeps the filter's empty text when the search alone would match", async () => {
            await renderPanel({ copy: true, tree: [node("about", "About")] });

            fireEvent.click(screen.getByText("Flagged"));
            fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
                target: { value: "About" }
            });

            expect(screen.getByText("No flagged nodes.")).toBeTruthy();
            expect(screen.queryByText('No nodes match "About".')).toBeNull();
        });

        it("says no node matches a search that matches nothing under a filter", async () => {
            await renderPanel({ copy: true, tree: [node("about", "About")] });

            fireEvent.click(screen.getByText("Flagged"));
            fireEvent.change(screen.getByPlaceholderText("Search titles, targets, URLs"), {
                target: { value: "zzz" }
            });

            expect(screen.getByText('No nodes match "zzz".')).toBeTruthy();
            expect(screen.queryByText("No flagged nodes.")).toBeNull();
        });

        it("selects all shown checkable nodes from Select all", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });

            fireEvent.click(screen.getByText("Flagged"));
            fireEvent.click(screen.getByRole("button", { name: "Select all (2)" }));

            expect(presenter.copyEditor.vm.selectedIds).toEqual(["plc", "news"]);
        });

        it("marks a node from the node actions menu", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });
            act(() => presenter.select("plc"));

            const items = await openNodeActions();
            expect(items.map(item => item.textContent)).not.toContain("Mark as reviewed");
            clickMenuItem(items, "Mark as translated");

            expect(presenter.copyEditor.vm.checkableIds).toEqual(["news"]);
        });

        it("offers Mark as reviewed for a node changed by sync", async () => {
            const presenter = await renderPanel({ copy: true, tree: reviewTree() });
            act(() => presenter.select("news"));

            const items = await openNodeActions();
            expect(items.map(item => item.textContent)).not.toContain("Mark as translated");
            clickMenuItem(items, "Mark as reviewed");

            expect(presenter.copyEditor.vm.checkableIds).toEqual(["plc"]);
        });

        it("shows no checkbox and no dismiss in a read-only copy, but keeps the filter", async () => {
            await renderPanel({ copy: true, canEdit: false, tree: reviewTree() });

            expect(checkboxes()).toHaveLength(0);
            expect(within(rowOf("News")).queryByText("Mark as reviewed")).toBeNull();
            expect(screen.getByText("Flagged")).toBeTruthy();
        });

        it("shows neither checkboxes, dismiss nor filter in an original with only copy flags", async () => {
            await renderPanel({ tree: reviewTree() });

            expect(checkboxes()).toHaveLength(0);
            expect(screen.queryByText("Mark as reviewed")).toBeNull();
            expect(screen.queryByText("Flagged")).toBeNull();
        });

        it("shows no copy-only Tag on the rows of an original", async () => {
            await renderPanel({ tree: reviewTree() });

            expect(screen.queryByText("Needs translation")).toBeNull();
            expect(screen.queryByText("Missing translation")).toBeNull();
            expect(screen.queryByText("Moved by sync")).toBeNull();
            expect(screen.queryByText("Changed by sync")).toBeNull();
        });

        it("shows the filter without sync in an original with a flagged node", async () => {
            await renderPanel({
                tree: [...reviewTree(), node("legacy", "Legacy", [], { type: "removedType" })]
            });

            expect(checkboxes()).toHaveLength(0);
            expect(screen.getByText("Flagged")).toBeTruthy();
            expect(screen.queryByText("Changed by sync")).toBeNull();
        });

        it("filters an original to its flagged nodes", async () => {
            const presenter = await renderPanel({
                tree: [
                    node("about", "About", [node("legacy", "Legacy", [], { type: "removedType" })]),
                    node("contact", "Contact")
                ]
            });

            fireEvent.click(screen.getByText("Flagged"));

            expect(presenter.copyEditor.vm.filter).toBe("flagged");
            expect(screen.queryByText("Contact")).toBeNull();
            expect(screen.getByText("About").className).toContain(MUTED_CLASS);
            expect(screen.getByText("Legacy")).toBeTruthy();
        });

        it("says no node is flagged under an empty Flagged filter in an original", async () => {
            const presenter = await renderPanel({ tree: [node("contact", "Contact")] });

            act(() => presenter.copyEditor.setFilter("flagged"));

            expect(screen.getByText("No flagged nodes.")).toBeTruthy();
            expect(screen.getByText("All")).toBeTruthy();
        });
    });

    it("renders the rows in tree order with icons, tags and the unknown type text", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about", "company", "legacy"]));

        await screen.findByText("7 nodes");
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
        expect(screen.queryByText("Needs translation")).toBeNull();
        expect(within(rowOf("Legacy")).getByText("Unknown type")).toBeTruthy();
        expect(
            within(rowOf("Legacy")).getByText("Hidden on the website with its 1 child node.")
        ).toBeTruthy();
    });

    it("has no show generated toggle and counts the hand-made nodes", async () => {
        await renderPanel();

        expect(screen.queryByText(/generated/i)).toBeNull();
        expect(screen.getByText("7 nodes")).toBeTruthy();
    });

    it("expands a collapsed in-line list row into preview rows and the info row", async () => {
        const presenter = await renderPanel({ tree: inlineNewsTree() });
        expect(screen.queryByText("Article 1")).toBeNull();

        fireEvent.click(within(rowOf("News")).getByText(TRIGGER));

        expect(presenter.vm.expandedIds).toContain("news");
        await screen.findByText("Article 1");
        const article = rowOf("Article 1");
        expect(within(article).getByText("Preview")).toBeTruthy();
        expect(within(article).getByText("/news/article-1")).toBeTruthy();
        expect(within(article).queryByText("Drag to reorder")).toBeNull();
        expect(within(rowOf("News")).getByText("Drag to reorder")).toBeTruthy();
        expect(screen.queryByText("Article 6")).toBeNull();
        expect(
            screen.getByText(/^Preview from \d{2}:\d{2} · may differ from the live menu$/)
        ).toBeTruthy();
    });

    it("a preview row shows its tag before the URL, and the URL truncates", async () => {
        await renderPanel({ tree: inlineNewsTree() });
        fireEvent.click(within(rowOf("News")).getByText(TRIGGER));
        await screen.findByText("Article 1");

        const article = rowOf("Article 1");
        const tag = within(article).getByText("Preview");
        const url = within(article).getByText("/news/article-1");
        expect(tag.compareDocumentPosition(url) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(url.classList.contains("truncate")).toBe(true);
    });

    it("a preview row's title truncates and its tag wrapper never shrinks", async () => {
        await renderPanel({ tree: inlineNewsTree() });
        fireEvent.click(within(rowOf("News")).getByText(TRIGGER));
        await screen.findByText("Article 1");

        const article = rowOf("Article 1");
        const title = within(article).getByText("Article 1");
        const tag = within(article).getByText("Preview");
        expect(title.classList.contains("truncate")).toBe(true);
        expect(title.classList.contains("min-w-0")).toBe(true);
        expect(tag.closest(".shrink-0")).toBeTruthy();
    });

    it("reads the preview again from Refresh on the info row", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["news"]));
        await screen.findByText("Article 1");
        const load = vi.spyOn(presenter.generated, "load");

        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

        expect(load).toHaveBeenCalledTimes(1);
        expect(load.mock.calls[0][0].nodes.map(item => item.id)).toEqual(["news"]);
        expect(await screen.findByText("Article 1")).toBeTruthy();
    });

    it("shows a spinner on the list node's arrow and no preview rows while Refresh reads", async () => {
        const pending = deferred<PreviewResult>();
        let calls = 0;
        const presenter = await renderPanel({
            previewExecute: async () => {
                calls += 1;
                return calls === 1 ? Result.ok(PREVIEW) : pending.promise;
            }
        });
        act(() => presenter.setExpandedIds(["news"]));
        await screen.findByText("Article 1");
        expect(rowOf("News").querySelector("svg circle")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

        await waitFor(() => expect(screen.queryByText("Article 1")).toBeNull());
        const news = rowOf("News");
        expect(within(news).queryByText(TRIGGER)).toBeNull();
        expect(news.querySelector("svg circle")).toBeTruthy();

        await act(async () => pending.resolve(Result.ok(PREVIEW)));
        expect(await screen.findByText("Article 1")).toBeTruthy();
        expect(within(rowOf("News")).getByText(TRIGGER)).toBeTruthy();
        expect(rowOf("News").querySelector("svg circle")).toBeNull();
    });

    it("selects nothing from a click on a preview row or the info row", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["news"]));
        await screen.findByText("Article 1");
        const selectedBefore = presenter.vm.selectedId;

        fireEvent.click(screen.getByText("Article 1"));
        fireEvent.click(screen.getByText(/^Preview from /));

        expect(presenter.vm.selectedId).toBe(selectedBefore);
        expect(selectedBefore).not.toBe("news");
    });

    it("says a failed preview read could not load, with Refresh, and keeps working", async () => {
        const presenter = await renderPanel({ previewFails: true });
        act(() => presenter.setExpandedIds(["news"]));

        expect(await screen.findByText("Couldn't load the preview.")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Refresh" })).toBeTruthy();
        expect(screen.queryByText("Article 1")).toBeNull();

        fireEvent.click(screen.getByText("About"));
        expect(presenter.vm.selectedId).toBe("about");
    });

    it("expands a childless list node from its trigger", async () => {
        const presenter = await renderPanel();

        fireEvent.click(within(rowOf("News")).getByText(TRIGGER));

        expect(presenter.vm.expandedIds).toContain("news");
        expect(await screen.findByText("Article 1")).toBeTruthy();
    });

    it("gives a list node no expand trigger without canEdit", async () => {
        await renderPanel({ canEdit: false });

        expect(within(rowOf("News")).queryByText(TRIGGER)).toBeNull();
    });

    it("expands a focused collapsed list node with ArrowRight and loads its preview", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("news"));

        expect(pressOnTree("ArrowRight").defaultPrevented).toBe(true);

        expect(presenter.vm.expandedIds).toContain("news");
        expect(await screen.findByText("Article 1")).toBeTruthy();
    });

    it("shows the last generated count on a collapsed list node, not while open or never read", async () => {
        const seven: ListNodePreview[] = [{ ...PREVIEW[0], nodes: PREVIEW[0].nodes.slice(0, 7) }];
        const presenter = await renderPanel({ previewExecute: async () => Result.ok(seven) });
        expect(within(rowOf("News")).queryByText(/generated/)).toBeNull();

        act(() => presenter.setExpandedIds(["news"]));
        await screen.findByText("Article 1");
        expect(within(rowOf("News")).queryByText("7 generated")).toBeNull();

        act(() => presenter.setExpandedIds([]));

        expect(within(rowOf("News")).getByText("7 generated")).toBeTruthy();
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

    it("shows the chevron only on rows with rows under them", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about", "company"]));

        await screen.findByText("PLC partners");
        expect(within(rowOf("Company")).getByText("Open / Close tree item")).toBeTruthy();
        expect(within(rowOf("PLC partners")).queryByText("Open / Close tree item")).toBeNull();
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

    it("shows the preview rows note and the list node usage when a list node exists", async () => {
        await renderPanel();

        expect(
            screen.getByText(
                "Preview rows show what a list returns now. They can't be dragged or edited."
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

        expect(screen.queryByText(/Preview rows show what a list returns now/)).toBeNull();
        expect(screen.queryByText("List nodes")).toBeNull();
        expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("words the hidden note of an unknown type without children and with several", async () => {
        await renderPanel({
            tree: [
                node("bare", "Bare", [], { type: "removedType" }),
                node("busy", "Busy", [node("a", "A"), node("b", "B"), node("c", "C")], {
                    type: "removedType"
                })
            ]
        });

        expect(within(rowOf("Bare")).getByText("Hidden on the website.")).toBeTruthy();
        expect(
            within(rowOf("Busy")).getByText("Hidden on the website with its 3 child nodes.")
        ).toBeTruthy();
    });

    it("shows the empty state for a tree without nodes", async () => {
        const presenter = await renderPanel({ tree: [] });

        expect(screen.getByText("No nodes yet")).toBeTruthy();
        expect(screen.getByText("Add the first node of this menu.")).toBeTruthy();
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

    it("leaves Tab and Shift+Tab to the browser, so focus leaves the tree", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("news"));
        const before = presenter.vm.tree;

        expect(pressOnTree("Tab").defaultPrevented).toBe(false);
        expect(pressOnTree("Tab", { shiftKey: true }).defaultPrevented).toBe(false);
        expect(presenter.vm.tree).toBe(before);
    });

    it("indents with Alt+ArrowRight and outdents with Alt+ArrowLeft, not opening or closing", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("news"));

        expect(pressOnTree("ArrowRight", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.tree.map(item => item.id)).toEqual(["about", "legacy", "contact"]);
        expect(presenter.vm.tree[0].children.map(item => item.id)).toEqual(["company", "news"]);
        expect(presenter.vm.expandedIds).not.toContain("news");

        expect(pressOnTree("ArrowLeft", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.tree.map(item => item.id)).toEqual([
            "about",
            "news",
            "legacy",
            "contact"
        ]);
    });

    it("prevents the default of Alt+arrows even when the node cannot move (no browser Back)", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about"]));
        act(() => presenter.select("about"));
        const before = presenter.vm.tree;

        // A top level node has nothing to outdent from; it stays open.
        expect(pressOnTree("ArrowLeft", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.expandedIds).toContain("about");
        // The first node has nothing to indent into or to move above.
        expect(pressOnTree("ArrowRight", { altKey: true }).defaultPrevented).toBe(true);
        expect(pressOnTree("ArrowUp", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.tree).toBe(before);
    });

    it("reorders with Alt+ArrowUp and Alt+ArrowDown", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("news"));

        expect(pressOnTree("ArrowUp", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.tree.map(item => item.id)).toEqual([
            "news",
            "about",
            "legacy",
            "contact"
        ]);
        expect(pressOnTree("ArrowDown", { altKey: true }).defaultPrevented).toBe(true);
        expect(presenter.vm.tree.map(item => item.id)).toEqual([
            "about",
            "news",
            "legacy",
            "contact"
        ]);
    });

    it("closes an open row with ArrowLeft and lets it through on a closed one", async () => {
        const presenter = await renderPanel();
        act(() => presenter.setExpandedIds(["about"]));
        act(() => presenter.select("about"));

        expect(pressOnTree("ArrowLeft").defaultPrevented).toBe(true);
        expect(presenter.vm.expandedIds).not.toContain("about");
        expect(pressOnTree("ArrowLeft").defaultPrevented).toBe(false);
    });

    it("lets ArrowDown through on the last row", async () => {
        const presenter = await renderPanel();
        act(() => presenter.select("contact"));

        expect(pressOnTree("ArrowDown").defaultPrevented).toBe(false);
        expect(presenter.vm.selectedId).toBe("contact");
    });
});
