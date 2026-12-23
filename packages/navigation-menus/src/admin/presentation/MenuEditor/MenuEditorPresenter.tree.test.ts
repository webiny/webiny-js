import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { runInAction } from "mobx";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodePosition } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTreeMoves } from "~/admin/domain/menuTree/EditorTreeMoves.js";
import { EditorTreeEdits } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { NODE_ID_PATTERN } from "~/shared/menuTree.js";
import type { MoveDirection } from "./abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { MoveInCopyPreference } from "./MoveInCopyPreference.js";
import { NodeSearch } from "./NodeSearch.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface ISetupOptions {
    tree?: EditorNode[];
    copy?: boolean;
    canEdit?: boolean;
    previewListNodes?: Mock;
    buildStatus?: MenuBuildStatus;
}

interface ISavingState {
    saving: boolean;
}

type PositionFn = (tree: EditorNode[], id: string) => NodePosition | null;

interface IMoveCase {
    direction: MoveDirection;
    id: string;
    position: PositionFn;
}

const node = (
    id: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children,
    ...extra
});

/** a(b(c), d), e, f — c is an external link titled "PLC partners". */
const createTree = (): EditorNode[] => [
    node("a", [
        node("b", [
            node("c", [], {
                type: "external",
                title: "PLC partners",
                data: { url: "https://partners.example.com" }
            })
        ]),
        node("d")
    ]),
    node("e"),
    node("f")
];

/** l1 … l10, each the only child of the previous one. */
const createChain = (): EditorNode => {
    let current = node("l10");
    for (let level = 9; level >= 1; level--) {
        current = node(`l${level}`, [current]);
    }
    return current;
};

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
    { type: "external", defaultData: () => ({ url: "" }) }
];

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en-US", name: "English (US)" },
    { id: "2", code: "de-DE", name: "Deutsch (de-DE)" }
];

const createDetails = (tree: EditorNode[], copy: boolean): MenuDetails => {
    const menuId = copy ? "main-de" : "main";
    return {
        menu: {
            id: `${menuId}#0002`,
            menuId,
            version: 2,
            status: "draft",
            locked: false,
            title: "Main menu",
            language: copy ? "de-DE" : "en-US",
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
        record: {
            menuId,
            groupId: "group-main",
            source: copy ? "main" : null,
            syncMode: copy ? "draft" : null
        },
        publishedRevisionId: null,
        token: {
            systemStamp: null,
            savedOn: "2026-12-04T10:00:00.000Z",
            latestRevisionId: `${menuId}#0002`,
            publishedRevisionId: null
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

describe("MenuEditorPresenter tree commands", () => {
    let presenter: Abstraction.Interface;
    let storage: Map<string, unknown>;
    let getMenu: Mock;
    let getMenuBuildStatus: Mock;
    let updateMenu: Mock;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const copy = options.copy ?? false;
        const details = createDetails(options.tree ?? createTree(), copy);

        getMenu = vi.fn(async () => Result.ok(details));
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
        getMenuBuildStatus = vi.fn(async () => Result.ok(options.buildStatus ?? BUILD));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.ok(LANGUAGES))
        } as unknown as ListLanguagesUseCase.Interface);

        const canEdit = options.canEdit ?? true;
        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => canEdit),
            canCreate: vi.fn(() => true),
            canPublish: vi.fn(() => true),
            canUnpublish: vi.fn(() => true),
            canDelete: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);

        storage = new Map();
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

        container.registerInstance(RebuildMenuUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as RebuildMenuUseCase.Interface);
        container.registerInstance(StopMenuBuildUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as StopMenuBuildUseCase.Interface);
        container.registerInstance(UnpublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as UnpublishMenuUseCase.Interface);
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        container.registerInstance(PreviewListNodesUseCase, {
            execute: options.previewListNodes ?? vi.fn(async () => Result.ok([]))
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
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
        presenter = container.resolve(Abstraction);
        presenter.setNodeTypeConfigs(CONFIGS);
        await presenter.load({ menuId: details.menu.menuId, revision: null });
    };

    const childIds = (id: string | null): string[] => {
        const nodes =
            id === null ? presenter.vm.tree : EditorTree.findNode(presenter.vm.tree, id)?.children;
        return (nodes ?? []).map(item => item.id);
    };

    const setSaving = (saving: boolean): void => {
        runInAction(() => {
            (presenter as unknown as ISavingState).saving = saving;
        });
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("add", () => {
        it("opens the add node dialog with the position text and closes it on add", async () => {
            await setup();

            presenter.openAddNode(null);
            expect(presenter.vm.dialog).toEqual({
                kind: "addNode",
                parentId: null,
                positionText: "Top level"
            });

            presenter.openAddNode("b");
            expect(presenter.vm.dialog).toEqual({
                kind: "addNode",
                parentId: "b",
                positionText: "Child of A › B"
            });

            presenter.addNode("group", "b");
            expect(presenter.vm.dialog).toBeNull();
        });

        it("clears the add node search on open, cancel, add, load and dispose", async () => {
            await setup();
            const search = (): string => presenter.addNodeDialog.vm.search;

            presenter.openAddNode(null);
            presenter.addNodeDialog.setSearch("ext");
            expect(search()).toBe("ext");
            presenter.cancelDialog();
            expect(search()).toBe("");

            presenter.addNodeDialog.setSearch("ext");
            presenter.openAddNode("b");
            expect(search()).toBe("");

            presenter.addNodeDialog.setSearch("ext");
            presenter.addNode("group", "b");
            expect(search()).toBe("");

            presenter.openAddNode(null);
            presenter.addNodeDialog.setSearch("ext");
            await presenter.load({ menuId: "main", revision: null });
            expect(presenter.vm.dialog).toBeNull();
            expect(search()).toBe("");

            presenter.openAddNode(null);
            presenter.addNodeDialog.setSearch("ext");
            presenter.dispose();
            expect(search()).toBe("");
        });

        it("shows the editor's node types filtered by the search, grouped", async () => {
            await setup();
            presenter.openAddNode(null);

            expect(presenter.addNodeDialog.vm.placeholder).toBe("Search 3 types");
            presenter.addNodeDialog.setSearch("  EXT ");
            const groups = presenter.addNodeDialog.vm.groups.map(group => ({
                label: group.label,
                types: group.types.map(nodeType => nodeType.type)
            }));
            expect(groups).toEqual([{ label: "Basic", types: ["external"] }]);
        });

        it("adds a node at the end of the top level and selects it", async () => {
            await setup();

            presenter.addNode("group", null);

            const ids = childIds(null);
            expect(ids).toHaveLength(4);
            const added = presenter.vm.tree[3];
            expect(added.id).toMatch(NODE_ID_PATTERN);
            expect(added).toEqual({
                id: added.id,
                type: "group",
                title: "",
                data: {},
                extensions: {},
                children: []
            });
            expect(presenter.vm.selectedId).toBe(added.id);
            expect(presenter.vm.dirty).toBe(true);
        });

        it("adds a child with its type's default data and opens the parent", async () => {
            await setup();

            presenter.addNode("external", "b");

            const added = EditorTree.findNode(presenter.vm.tree, "b")?.children[1];
            expect(added?.id).toMatch(NODE_ID_PATTERN);
            expect(added?.type).toBe("external");
            expect(added?.data).toEqual({ url: "" });
            expect(presenter.vm.selectedId).toBe(added?.id);
            expect(presenter.vm.expandedIds).toEqual(expect.arrayContaining(["a", "b"]));
        });

        it("clears an active search so the new node shows", async () => {
            await setup();
            presenter.setSearch("plc");

            presenter.addNode("group", "b");

            const added = EditorTree.findNode(presenter.vm.tree, "b")?.children[1];
            expect(added).toBeDefined();
            expect(presenter.vm.search).toBe("");
            expect(presenter.vm.filterIds).toBeNull();
            expect(presenter.vm.moveDisabledReason).toBeNull();
            expect(presenter.vm.selectedId).toBe(added?.id);
        });

        it("refuses a type the server does not list and a parent that cannot hold children", async () => {
            await setup({ tree: [node("a"), node("list", [], { type: "testList" })] });

            presenter.addNode("missing", null);
            presenter.addNode("group", "list");
            presenter.addNode("group", "nope");

            expect(childIds(null)).toEqual(["a", "list"]);
            expect(childIds("list")).toEqual([]);
        });
    });

    describe("delete", () => {
        it("deletes a leaf at once", async () => {
            await setup();
            presenter.select("d");

            presenter.deleteNode("d");

            expect(childIds("a")).toEqual(["b"]);
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.selectedId).toBe("a");
        });

        it("confirms the delete of a node with children", async () => {
            await setup();

            presenter.deleteNode("a");
            expect(presenter.vm.dialog).toEqual({
                kind: "deleteNode",
                nodeId: "a",
                title: "A",
                descendants: 3
            });
            expect(childIds(null)).toEqual(["a", "e", "f"]);

            presenter.cancelDialog();
            expect(presenter.vm.dialog).toBeNull();
            expect(childIds(null)).toEqual(["a", "e", "f"]);

            presenter.deleteNode("a");
            presenter.confirmDeleteNode();
            expect(presenter.vm.dialog).toBeNull();
            expect(childIds(null)).toEqual(["e", "f"]);
        });
    });

    describe("moveNodeTo", () => {
        it("refuses a drop into a descendant", async () => {
            await setup();
            const before = presenter.vm.tree;

            expect(presenter.moveNodeTo("a", { parentId: "c", index: 0 })).toBe(false);
            expect(presenter.vm.tree).toBe(before);
        });

        it("refuses a drop past the depth limit", async () => {
            await setup({ tree: [createChain(), node("x")] });
            const before = presenter.vm.tree;

            expect(presenter.moveNodeTo("x", { parentId: "l10", index: 0 })).toBe(false);
            expect(presenter.vm.tree).toBe(before);
        });

        it("does nothing at the node's current position", async () => {
            await setup({ copy: true, tree: [node("a", [], { sourceNodeId: "src-a" })] });
            const before = presenter.vm.tree;

            expect(presenter.moveNodeTo("a", { parentId: null, index: 0 })).toBe(false);
            expect(presenter.vm.tree).toBe(before);
            expect(presenter.vm.dialog).toBeNull();
        });

        it("applies an allowed drop and opens the new parent", async () => {
            await setup();

            expect(presenter.moveNodeTo("f", { parentId: "a", index: 0 })).toBe(true);
            expect(childIds("a")).toEqual(["f", "b", "d"]);
            expect(childIds(null)).toEqual(["a", "e"]);
            expect(presenter.vm.expandedIds).toContain("a");
        });
    });

    describe("moveSelected", () => {
        const cases: IMoveCase[] = [
            { direction: "up", id: "d", position: EditorTreeMoves.moveUpPosition },
            { direction: "down", id: "b", position: EditorTreeMoves.moveDownPosition },
            { direction: "indent", id: "d", position: EditorTreeMoves.indentPosition },
            { direction: "outdent", id: "b", position: EditorTreeMoves.outdentPosition }
        ];

        it.each(cases)("$direction moves to the tree domain's position", async item => {
            await setup();
            const before = presenter.vm.tree;
            const to = item.position(before, item.id);
            if (to === null) {
                throw new Error("Expected a target position.");
            }
            presenter.select(item.id);

            expect(presenter.moveSelected(item.direction)).toBe(true);

            expect(presenter.vm.tree).toEqual(EditorTreeEdits.moveNode(before, item.id, to));
        });

        it("opens the new parent on indent", async () => {
            await setup();
            presenter.setExpandedIds([]);
            presenter.select("e");

            presenter.moveSelected("indent");

            expect(childIds("a")).toEqual(["b", "d", "e"]);
            expect(presenter.vm.expandedIds).toContain("a");
        });

        it("does nothing at the first place", async () => {
            await setup();
            const before = presenter.vm.tree;
            presenter.select("a");

            expect(presenter.moveSelected("up")).toBe(false);
            expect(presenter.moveSelected("outdent")).toBe(false);
            presenter.select("b");
            expect(presenter.moveSelected("indent")).toBe(false);

            expect(presenter.vm.tree).toBe(before);
        });
    });

    describe("moves in a copy", () => {
        const copyTree = (): EditorNode[] => [
            node("a", [], { sourceNodeId: "src-a" }),
            node("b", [], { sourceNodeId: "src-b" }),
            node("c")
        ];

        it("asks before moving a synced node and asks again next time", async () => {
            await setup({ copy: true, tree: copyTree() });
            presenter.select("a");

            // Waiting for the dialog counts as acting.
            expect(presenter.moveSelected("down")).toBe(true);
            expect(presenter.vm.dialog).toEqual({
                kind: "moveInCopy",
                nodeId: "a",
                to: { parentId: null, index: 1 },
                title: "A",
                sourceLanguageLabel: "English (US)"
            });
            expect(childIds(null)).toEqual(["a", "b", "c"]);

            presenter.confirmMoveInCopy(false);
            expect(presenter.vm.dialog).toBeNull();
            expect(childIds(null)).toEqual(["b", "a", "c"]);
            expect(storage.size).toBe(0);

            presenter.moveSelected("down");
            expect(presenter.vm.dialog?.kind).toBe("moveInCopy");
            expect(childIds(null)).toEqual(["b", "a", "c"]);
        });

        it("returns false from moveNodeTo while the dialog asks", async () => {
            await setup({ copy: true, tree: copyTree() });

            expect(presenter.moveNodeTo("b", { parentId: null, index: 0 })).toBe(false);
            expect(presenter.vm.dialog?.kind).toBe("moveInCopy");
            expect(childIds(null)).toEqual(["a", "b", "c"]);
        });

        it("keeps don't ask again for the menu", async () => {
            await setup({ copy: true, tree: copyTree() });

            presenter.moveNodeTo("b", { parentId: null, index: 0 });
            presenter.confirmMoveInCopy(true);

            expect(storage.get("navigationMenus.moveInCopy.main-de")).toBe("1");
            expect(MoveInCopyPreference.storageKey("main-de")).toBe(
                "navigationMenus.moveInCopy.main-de"
            );
            expect(childIds(null)).toEqual(["b", "a", "c"]);

            expect(presenter.moveNodeTo("a", { parentId: null, index: 2 })).toBe(true);
            expect(presenter.vm.dialog).toBeNull();
            expect(childIds(null)).toEqual(["b", "c", "a"]);
        });

        it("moves a node added in the copy without asking", async () => {
            await setup({ copy: true, tree: copyTree() });

            expect(presenter.moveNodeTo("c", { parentId: null, index: 0 })).toBe(true);
            expect(presenter.vm.dialog).toBeNull();
        });
    });

    describe("labels", () => {
        const page = (id: string, extra: Partial<EditorNode> = {}): EditorNode =>
            node("page", [], { type: "external", title: "", data: { id }, ...extra });
        const builtWith = (id: string, title: string): MenuBuildStatus => ({
            ...BUILD,
            targetTitles: { page: { type: "external", data: { id }, title } }
        });
        const rowLabel = (): string | undefined =>
            presenter.nodeTree.vm.rows.find(row => row.id === "page")?.label;

        it("a finished build changes the label without unsaved changes", async () => {
            const tree = [page("1")];
            await setup({ tree, buildStatus: { ...BUILD, building: true } });
            const labels: Array<string | undefined> = [];
            const stop = autorun(() => labels.push(rowLabel()));

            getMenuBuildStatus.mockResolvedValue(Result.ok(builtWith("1", "About us")));
            await presenter.build.refresh();
            stop();

            expect(labels[0]).toBe("External link");
            expect(labels[labels.length - 1]).toBe("About us");
            expect(presenter.vm.dirty).toBe(false);
        });

        it("a retargeted node never shows its old target's title", async () => {
            await setup({ tree: [page("1")], buildStatus: builtWith("1", "About us") });
            expect(rowLabel()).toBe("About us");
            const saved = createDetails([page("2")], false);
            updateMenu.mockResolvedValue(Result.ok({ ...saved, warnings: [] }));
            presenter.updateNode("page", { data: { id: "2" } });
            expect(rowLabel()).toBe("External link");
            await presenter.save();
            expect(presenter.vm.dirty).toBe(false);
            expect(rowLabel()).toBe("External link");

            await setup({ tree: [page("1")], buildStatus: { ...BUILD, building: true } });
            presenter.nodeForm.setTargetTitle("page", "About us");
            expect(rowLabel()).toBe("About us");
            getMenu.mockResolvedValue(
                Result.ok(createDetails([page("2", { targetTitle: "Contact" })], false))
            );
            getMenuBuildStatus.mockResolvedValue(Result.ok(BUILD));
            await presenter.build.refresh();
            await vi.waitFor(() => expect(presenter.vm.tree[0].data).toEqual({ id: "2" }));
            expect(rowLabel()).toBe("Contact");
        });
    });

    describe("search", () => {
        it("filters to the matches and their ancestors and turns moves off", async () => {
            await setup();
            presenter.setExpandedIds([]);
            presenter.select("e");
            const before = presenter.vm.tree;

            presenter.setSearch("plc");

            expect(presenter.vm.search).toBe("plc");
            expect(presenter.vm.filterIds).toEqual(["a", "b", "c"]);
            expect(presenter.vm.expandedIds).toEqual(expect.arrayContaining(["a", "b"]));
            expect(presenter.vm.moveDisabledReason).toBe("Clear the search to move nodes.");
            expect(presenter.moveNodeTo("f", { parentId: null, index: 0 })).toBe(false);
            expect(presenter.moveSelected("down")).toBe(false);
            expect(presenter.vm.tree).toBe(before);

            presenter.setSearch("");
            expect(presenter.vm.filterIds).toBeNull();
            expect(presenter.vm.moveDisabledReason).toBeNull();
        });

        it("matches the title, the type label and the URL, case-insensitive", () => {
            const tree = createTree();
            const label = (item: EditorNode): string => item.title ?? "";
            const typeLabel = (type: string): string =>
                NODE_TYPES.find(item => item.type === type)?.label ?? type;

            expect(NodeSearch.ids(tree, "", label, typeLabel, null)).toBeNull();
            expect(NodeSearch.ids(tree, "PARTNERS.EXAMPLE", label, typeLabel, null)).toEqual([
                "a",
                "b",
                "c"
            ]);
            expect(NodeSearch.ids(tree, "external link", label, typeLabel, null)).toEqual([
                "a",
                "b",
                "c"
            ]);
            expect(NodeSearch.ids(tree, "e", label, typeLabel, null)).toEqual(["a", "b", "c", "e"]);
            expect(NodeSearch.ids(tree, "zzz", label, typeLabel, null)).toEqual([]);
        });
    });

    describe("selectSibling", () => {
        it("follows the visible rows and skips collapsed children", async () => {
            await setup();
            presenter.setExpandedIds(["a"]);
            presenter.select("a");

            expect(presenter.selectSibling("next")).toBe(true);
            expect(presenter.vm.selectedId).toBe("b");
            presenter.selectSibling("next");
            expect(presenter.vm.selectedId).toBe("d");
            presenter.selectSibling("next");
            expect(presenter.vm.selectedId).toBe("e");
            presenter.selectSibling("previous");
            expect(presenter.vm.selectedId).toBe("d");
        });

        it("skips rows the search filters out", async () => {
            await setup();
            presenter.setSearch("plc");
            presenter.select("a");

            presenter.selectSibling("next");
            expect(presenter.vm.selectedId).toBe("b");
            presenter.selectSibling("next");
            expect(presenter.vm.selectedId).toBe("c");
            expect(presenter.selectSibling("next")).toBe(false);
            expect(presenter.vm.selectedId).toBe("c");
        });
    });

    describe("updateNode", () => {
        it("patches the node and keeps its sync flags", async () => {
            await setup({ tree: [node("a", [], { needsTranslation: true })] });

            presenter.updateNode("a", { title: "Home" });

            expect(presenter.vm.tree[0]).toMatchObject({ title: "Home", needsTranslation: true });
            expect(presenter.vm.dirty).toBe(true);
        });
    });

    describe("dirty", () => {
        it("is off again after a title is typed and cleared", async () => {
            await setup({ tree: [node("a", [], { title: undefined })] });

            presenter.updateNode("a", { title: "Home" });
            presenter.updateNode("a", { title: "" });

            expect(presenter.vm.dirty).toBe(false);
        });
    });

    describe("blocked editing", () => {
        const runEveryCommand = (): void => {
            presenter.openAddNode(null);
            presenter.addNode("group", null);
            presenter.deleteNode("d");
            presenter.deleteNode("a");
            presenter.confirmDeleteNode();
            presenter.moveNodeTo("f", { parentId: "a", index: 0 });
            presenter.select("d");
            presenter.moveSelected("up");
            presenter.updateNode("e", { title: "Changed" });
        };

        it("changes nothing when read-only", async () => {
            await setup({ canEdit: false });
            const before = presenter.vm.tree;

            runEveryCommand();

            expect(presenter.vm.tree).toBe(before);
            expect(presenter.vm.dialog).toBeNull();
        });

        it("changes nothing while saving", async () => {
            await setup();
            const before = presenter.vm.tree;
            setSaving(true);

            presenter.addNode("group", null);
            expect(presenter.moveNodeTo("f", { parentId: "a", index: 0 })).toBe(false);
            runEveryCommand();

            expect(presenter.vm.tree).toBe(before);
            expect(presenter.vm.dialog).toBeNull();
        });
    });

    describe("list limit", () => {
        it("refuses a list node at the limit", async () => {
            const lists = Array.from({ length: MAX_LIST_NODES }, (_, index) =>
                node(`list${index}`, [], { type: "testList" })
            );
            await setup({ tree: lists });

            expect(presenter.vm.listNodeCount).toBe(20);
            expect(presenter.vm.listLimitReached).toBe(true);

            presenter.addNode("testList", null);
            expect(presenter.vm.tree).toHaveLength(20);

            presenter.addNode("group", null);
            expect(presenter.vm.tree).toHaveLength(21);
        });

        it("counts list nodes below the limit", async () => {
            await setup({ tree: [node("list", [], { type: "testList" })] });

            expect(presenter.vm.listNodeCount).toBe(1);
            expect(presenter.vm.listLimitReached).toBe(false);
        });
    });

    describe("addChildDisabledReason", () => {
        it("explains why a node cannot get a child", async () => {
            await setup({
                tree: [
                    createChain(),
                    node("list", [], { type: "testList" }),
                    node("ghost", [], { type: "removedType" }),
                    node("plain")
                ]
            });

            expect(presenter.addChildDisabledReason("list")).toBe(
                "List nodes get their children from their list."
            );
            expect(presenter.addChildDisabledReason("ghost")).toBe(
                "Unknown types can't be edited."
            );
            expect(presenter.addChildDisabledReason("l10")).toBe(
                "The menu is 10 levels deep here."
            );
            expect(presenter.addChildDisabledReason("l9")).toBeNull();
            expect(presenter.addChildDisabledReason("plain")).toBeNull();
        });
    });

    describe("preview loads on expand", () => {
        const answer = async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(
                nodes.map(item => ({
                    nodeId: item.id,
                    nodes: [],
                    totalCount: null,
                    queryError: null,
                    issues: []
                }))
            );

        /** a(b), news (list), legacy (a list node with a child from older data), deeplist (list). */
        const expandTree = (): EditorNode[] => [
            node("a", [node("b")]),
            node("news", [], { type: "testList" }),
            node("legacy", [node("deep")], { type: "testList" }),
            node("deeplist", [], { type: "testList" })
        ];

        const sentIds = (
            previewListNodes: Mock<(menuId: string, nodes: EditorNode[]) => Promise<unknown>>
        ): string[][] => previewListNodes.mock.calls.map(call => call[1].map(item => item.id));

        it("expanding a list node loads its preview, collapsing drops it, expanding again reads again", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.setExpandedIds(["news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());
            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(previewListNodes).toHaveBeenCalledWith("main", [expandTree()[1]]);

            presenter.setExpandedIds([]);
            expect(presenter.generated.vm.rows["news"]).toBeUndefined();

            presenter.setExpandedIds(["news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());
            expect(previewListNodes).toHaveBeenCalledTimes(2);
        });

        it("collapsing a list node keeps its last generated count", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());
            const count = presenter.generated.vm.lastCounts["news"];
            expect(typeof count).toBe("number");

            presenter.setExpandedIds([]);

            expect(presenter.generated.vm.lastCounts["news"]).toBe(count);
        });

        it("deleting a collapsed list node clears its last generated count", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());
            presenter.setExpandedIds([]);

            presenter.deleteNode("news");

            expect(presenter.generated.vm.lastCounts["news"]).toBeUndefined();
        });

        it("changing a list node's data clears its last generated count", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());
            presenter.setExpandedIds([]);

            presenter.updateNode("news", { title: "Latest news" });
            expect(presenter.generated.vm.lastCounts["news"]).toBeDefined();
            presenter.updateNode("news", { data: { limit: 3 } });

            expect(presenter.generated.vm.lastCounts["news"]).toBeUndefined();
        });

        it("deleting an expanded list node drops its open state and its preview", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news", "a"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["news"]).toBeDefined());

            presenter.deleteNode("news");

            expect(presenter.vm.expandedIds).toEqual(["a"]);
            expect(presenter.generated.vm.rows["news"]).toBeUndefined();
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("deleting a subtree drops the open state and previews of every node in it", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["legacy", "news"]);
            await vi.waitFor(() => expect(presenter.generated.vm.rows["legacy"]).toBeDefined());

            presenter.deleteNode("legacy");
            presenter.confirmDeleteNode();

            expect(presenter.vm.expandedIds).toEqual(["news"]);
            expect(presenter.generated.vm.rows["legacy"]).toBeUndefined();
            expect(presenter.generated.vm.rows["news"]).toBeDefined();
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("expanding a plain node reads nothing", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.setExpandedIds(["a"]);

            expect(presenter.vm.expandedIds).toEqual(["a"]);
            expect(previewListNodes).not.toHaveBeenCalled();
        });

        it("keeps a list node that stays expanded without reading it again", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news"]);

            presenter.setExpandedIds(["news", "a"]);

            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("selecting a node under a list node's ancestors loads only list nodes the reveal expands", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.select("deep");

            expect(presenter.vm.expandedIds).toEqual(["legacy"]);
            expect(sentIds(previewListNodes)).toEqual([["legacy"]]);
        });

        it("a reveal that expands no list node reads nothing", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.select("b");

            expect(presenter.vm.expandedIds).toEqual(["a"]);
            expect(previewListNodes).not.toHaveBeenCalled();
        });

        it("a search that expands ancestors loads only list nodes it expands", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.setSearch("deep");

            expect(presenter.vm.expandedIds).toEqual(["legacy"]);
            expect(sentIds(previewListNodes)).toEqual([["legacy"]]);
        });

        it("a search that expands two list nodes sends one preview call with both", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({
                // "plain" first: the load selects it, so the list preview widget reads nothing.
                tree: [
                    node("plain"),
                    node("first", [node("zebra1")], { type: "testList" }),
                    node("second", [node("zebra2")], { type: "testList" })
                ],
                previewListNodes
            });

            presenter.setSearch("zebra");

            expect(presenter.vm.expandedIds).toEqual(["first", "second"]);
            expect(sentIds(previewListNodes)).toEqual([["first", "second"]]);
        });

        it("preview row ids passed to setExpandedIds are ignored", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });

            presenter.setExpandedIds(["news", "gen:news:row-1", "all:news", "missing"]);

            expect(presenter.vm.expandedIds).toEqual(["news"]);
            expect(sentIds(previewListNodes)).toEqual([["news"]]);
        });

        it("refreshPreview reads the node again", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), previewListNodes });
            presenter.setExpandedIds(["news"]);

            presenter.refreshPreview("news");
            presenter.refreshPreview("a");
            presenter.refreshPreview("missing");

            expect(sentIds(previewListNodes)).toEqual([["news"], ["news"]]);
        });

        it("without canEdit an expand reads nothing", async () => {
            const previewListNodes = vi.fn(answer);
            await setup({ tree: expandTree(), canEdit: false, previewListNodes });

            presenter.setExpandedIds(["news"]);
            presenter.refreshPreview("news");

            expect(presenter.vm.expandedIds).toEqual(["news"]);
            expect(previewListNodes).not.toHaveBeenCalled();
        });
    });

    describe("list preview", () => {
        const listTree = (): EditorNode[] => [
            node("a"),
            node("news", [], { type: "testList", data: { limit: 3 } })
        ];

        it("hands its answer to the generated rows the editor exposes", async () => {
            const answers: ListNodePreview[] = [];
            const previewListNodes = vi.fn(async (_menuId: string, nodes: EditorNode[]) => {
                const answer = nodes.map(item => ({
                    nodeId: item.id,
                    nodes: [],
                    totalCount: answers.length,
                    queryError: null,
                    issues: []
                }));
                answers.push(...answer);
                return Result.ok(answer);
            });
            await setup({ tree: listTree(), previewListNodes });
            await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));

            presenter.select("news");
            presenter.listPreview.load();
            await vi.waitFor(() => expect(presenter.listPreview.vm.loading).toBe(false));

            expect(presenter.listPreview.vm.visible).toBe(true);
            expect(presenter.generated.previewFor(presenter.vm.tree[1])).toBe(
                answers[answers.length - 1]
            );
        });

        it("knows whether a node's data and placement equal the loaded tree's", async () => {
            await setup({ tree: listTree() });
            expect(presenter.isNodeDataUnchanged("news")).toBe(true);

            presenter.updateNode("news", { title: "Latest" });
            expect(presenter.isNodeDataUnchanged("news")).toBe(true);

            presenter.updateNode("news", { data: { limit: 4 } });
            expect(presenter.isNodeDataUnchanged("news")).toBe(false);

            presenter.updateNode("news", { data: { limit: 3 } });
            expect(presenter.isNodeDataUnchanged("news")).toBe(true);

            presenter.updateNode("news", { expandPlacement: "inline" });
            expect(presenter.isNodeDataUnchanged("news")).toBe(false);

            presenter.addNode("group", null);
            expect(presenter.isNodeDataUnchanged(presenter.vm.selectedId ?? "")).toBe(false);
        });
    });
});
