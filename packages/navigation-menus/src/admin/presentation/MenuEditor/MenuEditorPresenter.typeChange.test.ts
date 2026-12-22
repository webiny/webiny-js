import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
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
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

const node = (
    id: string,
    type: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type,
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children,
    ...extra
});

/**
 * link (external with a URL, overrides, an inline placement and a child), fresh (external with the
 * default data), menu (group with two children and a grandchild), mystery (unknown type).
 */
const createTree = (): EditorNode[] => [
    node("link", "external", [node("linkChild", "group")], {
        hidden: true,
        openIn: "blank",
        targetTitle: "Old target",
        data: { url: "https://x.test" },
        overrides: { title: "Partner" },
        expandPlacement: "inline",
        extensions: { badge: "New" }
    }),
    node("fresh", "external", [], { data: { url: "" } }),
    node("menu", "group", [
        node("menuChild", "group"),
        node("menuChild2", "group", [node("menuGrandchild", "group")])
    ]),
    node("mystery", "mysteryType")
];

/** One preview row titled with the node's type, so a test sees which query answered. */
const typedPreview = (item: EditorNode): ListNodePreview => ({
    nodeId: item.id,
    nodes: [{ key: `${item.id}-row`, title: item.type, url: null, reason: null }],
    totalCount: null,
    queryError: null,
    issues: []
});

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
    },
    {
        type: "otherList",
        label: "Other list",
        group: null,
        languageAware: true,
        expands: true,
        overridableSettings: []
    }
];

const CONFIGS: NodeTypeConfig[] = [
    { type: "group", linkless: true },
    { type: "external", defaultData: () => ({ url: "" }), fieldLabels: ["URL"] },
    { type: "testList", fieldLabels: ["Model", "Filter"] }
];

const createDetails = (tree: EditorNode[], copy: boolean): MenuDetails => ({
    menu: {
        id: "main#0002",
        menuId: "main",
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
        menuId: "main",
        groupId: "group-main",
        source: copy ? "root" : null,
        syncMode: copy ? "draft" : null
    },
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

describe("MenuEditorPresenter type change", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock<(menuId: string, nodes: EditorNode[]) => Promise<unknown>>;

    const find = (id: string): EditorNode | null => EditorTree.findNode(presenter.vm.tree, id);

    const setup = async (tree: EditorNode[], copy = false): Promise<void> => {
        vi.restoreAllMocks();
        const container = new Container();
        const details = createDetails(tree, copy);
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
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => true),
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
        container.registerInstance(RebuildMenuUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as RebuildMenuUseCase.Interface);
        container.registerInstance(StopMenuBuildUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as StopMenuBuildUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
        previewListNodes = vi.fn(async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(nodes.map(typedPreview))
        );
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
        } as unknown as PreviewListNodesUseCase.Interface);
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
        presenter = container.resolve(Abstraction);
        presenter.setNodeTypeConfigs(CONFIGS);
        await presenter.load({ menuId: "main", revision: null });
    };

    /** `MAX_LIST_NODES` test lists and the group "plain". */
    const createFullTree = (): EditorNode[] => [
        ...Array.from({ length: MAX_LIST_NODES }, (_, index) => node(`list${index}`, "testList")),
        node("plain", "group")
    ];

    beforeEach(async () => {
        await setup(createTree());
    });

    it("asks before clearing the settings and changes the type on confirm", () => {
        expect(presenter.changeNodeType("link", "group")).toBeNull();

        expect(presenter.vm.dialog).toEqual({
            kind: "changeType",
            nodeId: "link",
            type: "group",
            title: "Change to Group?",
            body: "These fields of External link are cleared: URL. The title, custom fields and child nodes stay."
        });
        expect(find("link")?.type).toBe("external");

        presenter.confirmTypeChange();

        const changed = find("link");
        expect(presenter.vm.dialog).toBeNull();
        expect(changed?.type).toBe("group");
        expect(changed?.data).toEqual({});
        expect(changed?.targetTitle).toBeUndefined();
        expect(changed?.overrides).toBeUndefined();
        expect(changed?.expandPlacement).toBeUndefined();
        expect(changed?.title).toBe("LINK");
        expect(changed?.hidden).toBe(true);
        expect(changed?.openIn).toBe("blank");
        expect(changed?.extensions).toEqual({ badge: "New" });
        expect(changed?.children.map(child => child.id)).toEqual(["linkChild"]);
        expect(presenter.vm.dirty).toBe(true);
    });

    it("changes nothing when the dialog is cancelled", () => {
        presenter.changeNodeType("link", "group");
        presenter.cancelDialog();

        expect(find("link")?.type).toBe("external");
        expect(find("link")?.data).toEqual({ url: "https://x.test" });
    });

    const rootIds = (): string[] => presenter.vm.tree.map(item => item.id);

    it("asks before a list type moves the children up and lifts them on confirm", () => {
        expect(presenter.changeNodeType("menu", "testList")).toBeNull();

        expect(presenter.vm.dialog).toEqual({
            kind: "changeType",
            nodeId: "menu",
            type: "testList",
            title: "Change to Test list?",
            body: "Its 2 child nodes move up one level. The title and custom fields stay."
        });
        expect(find("menu")?.type).toBe("group");
        expect(presenter.vm.dirty).toBe(false);

        presenter.confirmTypeChange();

        expect(presenter.vm.dialog).toBeNull();
        expect(rootIds()).toEqual(["link", "fresh", "menu", "menuChild", "menuChild2", "mystery"]);
        expect(find("menu")?.type).toBe("testList");
        expect(find("menu")?.children).toEqual([]);
        expect(find("menuChild2")?.children.map(child => child.id)).toEqual(["menuGrandchild"]);
        expect(presenter.vm.dirty).toBe(true);
    });

    it("lists the cleared fields and the one lifted child", () => {
        presenter.changeNodeType("link", "testList");

        expect(presenter.vm.dialog?.kind === "changeType" && presenter.vm.dialog.body).toBe(
            "These fields of External link are cleared: URL. The title and custom fields stay, and its 1 child node moves up one level."
        );

        presenter.confirmTypeChange();

        expect(rootIds()).toEqual(["link", "linkChild", "fresh", "menu", "mystery"]);
        expect(find("link")?.type).toBe("testList");
    });

    it("says only the move for one child when no field is lost", async () => {
        await setup([node("menu", "group", [node("menuChild", "group")])]);

        presenter.changeNodeType("menu", "testList");

        expect(presenter.vm.dialog?.kind === "changeType" && presenter.vm.dialog.body).toBe(
            "Its 1 child node moves up one level. The title and custom fields stay."
        );
    });

    it("keeps the cleared-settings text without labels when children move", async () => {
        await setup([node("menu", "group", [node("menuChild", "group")])]);
        presenter.updateNode("menu", { data: { note: "x" } });

        presenter.changeNodeType("menu", "testList");

        expect(presenter.vm.dialog?.kind === "changeType" && presenter.vm.dialog.body).toBe(
            "Its Group settings are cleared, and its 1 child node moves up one level."
        );
    });

    it("collapses an expanded node before lifting, so no preview read starts", async () => {
        await setup([node("menu", "group", [node("menuChild", "group")])]);
        presenter.setExpandedIds(["menu"]);
        previewListNodes.mockClear();

        presenter.changeNodeType("menu", "testList");
        presenter.confirmTypeChange();

        expect(find("menu")?.type).toBe("testList");
        expect(presenter.vm.expandedIds).not.toContain("menu");
        expect(previewListNodes).not.toHaveBeenCalled();
    });

    it("joins several cleared fields", async () => {
        await setup([node("news", "testList", [], { data: { modelId: "article" } })]);

        presenter.changeNodeType("news", "group");

        expect(presenter.vm.dialog?.kind === "changeType" && presenter.vm.dialog.body).toBe(
            "These fields of Test list are cleared: Model, Filter. The title, custom fields and child nodes stay."
        );
    });

    it("leaves the tree unchanged when a lifting change is cancelled", () => {
        const before = presenter.vm.tree;
        presenter.changeNodeType("menu", "testList");
        expect(presenter.vm.dialog?.kind).toBe("changeType");

        presenter.cancelDialog();

        expect(presenter.vm.tree).toBe(before);
        expect(find("menu")?.type).toBe("group");
        expect(presenter.vm.dirty).toBe(false);
    });

    it("shows only the type-change dialog when a copy lifts synced children", async () => {
        await setup(
            [
                node("menu", "group", [
                    node("menuChild", "group", [], { sourceNodeId: "src-child" }),
                    node("menuChild2", "group", [], { sourceNodeId: "src-child2" })
                ])
            ],
            true
        );

        presenter.changeNodeType("menu", "testList");
        expect(presenter.vm.dialog?.kind).toBe("changeType");

        presenter.confirmTypeChange();

        expect(presenter.vm.dialog).toBeNull();
        expect(rootIds()).toEqual(["menu", "menuChild", "menuChild2"]);
        expect(find("menu")?.type).toBe("testList");
        for (const id of ["menuChild", "menuChild2"]) {
            const lifted = find(id);
            expect(lifted?.movedBySync).toBeUndefined();
            expect(lifted?.changedBySync).toBeUndefined();
        }
        expect(find("menuChild")?.sourceNodeId).toBe("src-child");
        expect(find("menuChild2")?.sourceNodeId).toBe("src-child2");
    });

    it("refuses a list type when the menu has the most list nodes", async () => {
        await setup(createFullTree());

        expect(presenter.changeNodeType("plain", "testList")).toBe(
            `Unavailable: this menu has ${MAX_LIST_NODES} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`
        );
        expect(find("plain")?.type).toBe("group");
        expect(presenter.vm.dialog).toBeNull();
    });

    it("changes a list node to another list type at the limit", async () => {
        await setup(createFullTree());

        expect(presenter.changeNodeType("list0", "otherList")).toBeNull();

        expect(find("list0")?.type).toBe("otherList");
        expect(presenter.vm.listNodeCount).toBe(MAX_LIST_NODES);
    });

    it("retyping an expanded list node to another list type reads its preview again and shows no old rows", async () => {
        await setup([node("news", "testList"), node("plain", "group")]);
        presenter.setExpandedIds(["news"]);
        await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
        expect(presenter.generated.vm.rows.news?.rows.map(row => row.title)).toEqual(["testList"]);
        previewListNodes.mockClear();

        expect(presenter.changeNodeType("news", "otherList")).toBeNull();

        expect(presenter.generated.vm.rows.news).toBeUndefined();
        expect(presenter.vm.expandedIds).toEqual(["news"]);
        expect(previewListNodes).toHaveBeenCalledTimes(1);
        const [, sent] = previewListNodes.mock.calls[0];
        expect(sent.map(item => [item.id, item.type])).toEqual([["news", "otherList"]]);
        await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
        expect(presenter.generated.vm.rows.news?.rows.map(row => row.title)).toEqual(["otherList"]);
    });

    it("retyping an expanded list node to a plain type drops its preview and collapses it", async () => {
        await setup([node("news", "testList"), node("plain", "group")]);
        presenter.setExpandedIds(["news"]);
        await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
        previewListNodes.mockClear();

        expect(presenter.changeNodeType("news", "group")).toBeNull();

        expect(find("news")?.type).toBe("group");
        expect(presenter.generated.vm.rows.news).toBeUndefined();
        expect(presenter.generated.vm.readAt.news).toBeUndefined();
        expect(presenter.generated.vm.lastCounts.news).toBeUndefined();
        expect(presenter.vm.expandedIds).toEqual([]);
        expect(previewListNodes).not.toHaveBeenCalled();
    });

    it("refuses to retype an unknown node", () => {
        expect(presenter.changeNodeType("mystery", "group")).toBe("Unknown types can't be edited.");
        expect(find("mystery")?.type).toBe("mysteryType");
    });

    it("changes at once when the data is still the old type's default", () => {
        expect(presenter.changeNodeType("fresh", "group")).toBeNull();

        expect(presenter.vm.dialog).toBeNull();
        expect(find("fresh")?.type).toBe("group");
        expect(find("fresh")?.data).toEqual({});
    });

    it("sets the new type's default data", () => {
        presenter.changeNodeType("menuChild", "external");

        expect(find("menuChild")?.type).toBe("external");
        expect(find("menuChild")?.data).toEqual({ url: "" });
    });

    it("refuses through the node form and shows the reason there", async () => {
        await setup(createFullTree());
        presenter.select("plain");

        presenter.nodeForm.setType("testList");

        expect(presenter.nodeForm.vm.typeChangeRefusal).toBe(
            `Unavailable: this menu has ${MAX_LIST_NODES} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`
        );
        expect(find("plain")?.type).toBe("group");
    });
});
