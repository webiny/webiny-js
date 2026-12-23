import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { UnsavedEdits } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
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
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { StaleDialogState } from "./abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { GatewayValidationIssue } from "./ValidationIssues.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { StaleSaveText } from "./StaleSaveText.js";
import { WriteAdoption } from "./WriteAdoption.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

interface ISetupOptions {
    tree?: EditorNode[];
    copy?: boolean;
    canEdit?: boolean;
    canPublish?: boolean;
    duplicating?: boolean;
    /** Opens this older revision instead of the latest. */
    revision?: string;
    publishedRevisionId?: string | null;
}

interface ITombstonesState {
    tombstones: EditorNode[];
}

interface IMenuOverrides {
    id?: string;
    version?: number;
    status?: string;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    errorWithAction: Mock;
    infoWithAction: Mock;
    copyText: Mock;
}

const SAVED_ON = "2026-12-05T09:30:00.000Z";

const listPreview = (nodeId: string): ListNodePreview => ({
    nodeId,
    nodes: [],
    totalCount: null,
    queryError: null,
    issues: []
});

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

/** a(b(c), d), e — c is an external link. */
const createTree = (): EditorNode[] => [
    node("a", [
        node("b", [
            node("c", [], { type: "external", title: "Docs", data: { url: "https://x.io" } })
        ]),
        node("d")
    ]),
    node("e")
];

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        expands: false,
        overridableSettings: []
    },
    {
        type: "testList",
        label: "Test list",
        group: null,
        expands: true,
        overridableSettings: []
    },
    {
        type: "external",
        label: "External link",
        group: "Basic",
        expands: false,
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

const createToken = (menuId: string, overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: `${menuId}#0002`,
    publishedRevisionId: null,
    ...overrides
});

const createMenu = (
    menuId: string,
    tree: EditorNode[],
    overrides: IMenuOverrides = {}
): MenuRevisionData => ({
    id: overrides.id ?? `${menuId}#0002`,
    menuId,
    version: overrides.version ?? 2,
    status: overrides.status ?? "draft",
    locked: false,
    title: "Main menu",
    language: menuId === "main-de" ? "de-DE" : "en-US",
    tree,
    settings: {},
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const createDetails = (tree: EditorNode[], options: ISetupOptions): MenuDetails => {
    const copy = options.copy ?? false;
    const menuId = copy ? "main-de" : "main";
    const revision = options.revision;
    const publishedRevisionId = options.publishedRevisionId ?? null;
    return {
        menu: createMenu(menuId, tree, revision ? { id: revision, version: 1 } : {}),
        group: {
            groupId: "group-main",
            rootMenuId: "main",
            slug: "main",
            duplicating: options.duplicating ?? false,
            slugLocked: false
        },
        record: {
            menuId,
            groupId: "group-main",
            source: copy ? "main" : null,
            syncMode: copy ? "draft" : null
        },
        publishedRevisionId,
        token: createToken(menuId, { publishedRevisionId })
    };
};

const writeResult = (
    menuId: string,
    tree: EditorNode[],
    token: Partial<MenuEditToken>,
    menu: IMenuOverrides = {}
): MenuWriteResult => ({
    menu: createMenu(menuId, tree, menu),
    token: createToken(menuId, token),
    warnings: [],
    syncModeChanged: null
});

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const staleError = (data: Record<string, unknown>): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/Stale",
        message: "The navigation menu was changed in the meantime.",
        data
    });

describe("MenuEditorPresenter save and publish", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock<(menuId: string, nodes: EditorNode[]) => Promise<unknown>>;
    let getMenu: Mock;
    let updateMenu: Mock<(input: UpdateMenuInput) => Promise<unknown>>;
    let publishMenu: Mock;
    let getBuildStatus: Mock;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;
    let notifier: INotifierMocks;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const details = createDetails(options.tree ?? createTree(), options);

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
        getBuildStatus = vi.fn(async () => Result.ok(BUILD));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.ok(LANGUAGES))
        } as unknown as ListLanguagesUseCase.Interface);

        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        publishMenu = vi.fn();
        container.registerInstance(PublishMenuUseCase, {
            execute: publishMenu
        } as unknown as PublishMenuUseCase.Interface);

        const canEdit = options.canEdit ?? true;
        const canPublish = options.canPublish ?? true;
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => canEdit),
            canCreate: vi.fn(() => true),
            canPublish: vi.fn(() => canPublish),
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
        previewListNodes = vi.fn(async () => Result.ok([]));
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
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
        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        };
        presenter.setNotifier(notifier);
        presenter.setNodeTypeConfigs(CONFIGS);
        await presenter.load({
            menuId: details.menu.menuId,
            revision: options.revision ?? null
        });
    };

    /** Echoes the sent tree with the given token, as the server does for a plain save. */
    const echoSave = (token: Partial<MenuEditToken>): void => {
        updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
            Result.ok(writeResult(input.menuId, input.tree, token))
        );
    };

    const tombstones = (): EditorNode[] => (presenter as unknown as ITombstonesState).tombstones;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("save", () => {
        it("a save reads again only the expanded list nodes, a failed one included", async () => {
            await setup({
                tree: [
                    node("a"),
                    node("news", [], { type: "testList" }),
                    node("posts", [], { type: "testList" }),
                    node("events", [], { type: "testList" })
                ]
            });
            expect(previewListNodes).not.toHaveBeenCalled();
            // The answer misses "posts": its read failed.
            previewListNodes.mockImplementation(async (_menuId: string, nodes: EditorNode[]) =>
                Result.ok(
                    nodes.filter(item => item.id !== "posts").map(item => listPreview(item.id))
                )
            );
            presenter.setExpandedIds(["news", "posts"]);
            await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
            expect(presenter.generated.vm.failedIds).toEqual(["posts"]);
            previewListNodes.mockClear();
            echoSave({ savedOn: SAVED_ON });

            presenter.updateNode("a", { title: "Start" });
            await presenter.save();

            const sent = previewListNodes.mock.calls.map(call => call[1].map(item => item.id));
            expect(sent).toEqual([["news", "posts"]]);
            expect(previewListNodes.mock.calls[0][0]).toBe("main");
        });

        it("a save with two expanded list nodes sends one preview call with both", async () => {
            await setup({
                tree: [
                    node("a"),
                    node("news", [], { type: "testList" }),
                    node("posts", [], { type: "testList" })
                ]
            });
            presenter.setExpandedIds(["news", "posts"]);
            await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
            previewListNodes.mockClear();
            echoSave({ savedOn: SAVED_ON });

            presenter.updateNode("a", { title: "Start" });
            await presenter.save();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            const [menuId, nodes] = previewListNodes.mock.calls[0];
            expect(menuId).toBe("main");
            expect(nodes.map(item => item.id)).toEqual(["news", "posts"]);
        });

        it("a save with more than 20 expanded list nodes sends at most 20 in one call", async () => {
            const ids = Array.from({ length: MAX_LIST_NODES + 1 }, (_, index) => `list${index}`);
            await setup({
                tree: [node("a"), ...ids.map(id => node(id, [], { type: "testList" }))]
            });
            // Opened last-first: the cap keeps the first ones in tree order.
            presenter.setExpandedIds([...ids].reverse());
            await vi.waitFor(() => expect(presenter.generated.vm.loadingIds).toEqual([]));
            const opened = previewListNodes.mock.calls.map(call => call[1].map(item => item.id));
            expect(opened).toEqual([ids.slice(0, MAX_LIST_NODES)]);
            previewListNodes.mockClear();
            echoSave({ savedOn: SAVED_ON });

            presenter.updateNode("a", { title: "Start" });
            await presenter.save();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            const [, nodes] = previewListNodes.mock.calls[0];
            expect(nodes.map(item => item.id)).toEqual(ids.slice(0, MAX_LIST_NODES));
        });

        it("sends the token and the tree without tombstones and keeps the tombstone list", async () => {
            const tombstone = node("t", [], { excludedFromSync: true, sourceNodeId: "src-t" });
            await setup({ copy: true, tree: [node("a"), tombstone, node("e")] });
            const token = createToken("main-de");
            updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
                Result.ok(
                    writeResult("main-de", [...input.tree, tombstone], {
                        savedOn: SAVED_ON
                    })
                )
            );

            presenter.updateNode("a", { targetTitle: "Home" });
            expect(presenter.vm.dirty).toBe(false);
            presenter.updateNode("a", { title: "Start" });
            const saved = await presenter.save();

            expect(saved).toBe(true);
            expect(updateMenu).toHaveBeenCalledTimes(1);
            expect(updateMenu).toHaveBeenCalledWith({
                menuId: "main-de",
                token,
                tree: [node("a", [], { title: "Start", targetTitle: "Home" }), node("e")]
            });
            expect(presenter.vm.tree.map(item => item.id)).toEqual(["a", "e"]);
            expect(tombstones()).toEqual([tombstone]);
            expect(notifier.success).toHaveBeenCalledWith("Menu saved.");
        });

        it("adopts the returned token, so the next save sends it", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            expect(presenter.vm.dirty).toBe(false);

            presenter.updateNode("e", { title: "Contact us" });
            await presenter.save();

            expect(updateMenu).toHaveBeenCalledTimes(2);
            expect(updateMenu.mock.calls[1][0].token).toEqual(
                createToken("main", { savedOn: SAVED_ON })
            );
            expect(presenter.vm.dirty).toBe(false);
        });

        it("replaces the working and loaded trees and keeps the selection and open state", async () => {
            await setup();
            const returned = [
                node("a", [node("b", [node("c", [], { type: "external", title: "Docs" })])]),
                node("e", [], { title: "Contact" })
            ];
            updateMenu.mockResolvedValue(
                Result.ok(writeResult("main", returned, { savedOn: SAVED_ON }))
            );

            presenter.select("c");
            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            expect(presenter.vm.tree).toEqual(returned);
            expect(presenter.vm.dirty).toBe(false);
            expect(presenter.vm.selectedId).toBe("c");
            expect(presenter.vm.expandedIds).toEqual(["a", "b"]);
        });

        it("drops a selection and open ids that vanished from the returned tree", async () => {
            await setup();
            updateMenu.mockResolvedValue(
                Result.ok(writeResult("main", [node("e", [], { title: "Contact" })], {}))
            );

            presenter.select("c");
            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            expect(presenter.vm.selectedId).toBeNull();
            expect(presenter.vm.expandedIds).toEqual([]);
        });

        it("drops a needsTranslation flag the server cleared", async () => {
            await setup({
                copy: true,
                tree: [node("n", [], { sourceNodeId: "src-n", needsTranslation: true })]
            });
            updateMenu.mockImplementation(async (input: UpdateMenuInput) => {
                const cleared: EditorNode = { ...input.tree[0] };
                delete cleared.needsTranslation;
                return Result.ok(writeResult("main-de", [cleared], {}));
            });

            presenter.updateNode("n", { title: "Übersetzt" });
            expect(EditorTree.findNode(presenter.vm.tree, "n")?.needsTranslation).toBe(true);
            await presenter.save();

            const saved = EditorTree.findNode(presenter.vm.tree, "n");
            expect(saved?.title).toBe("Übersetzt");
            expect(saved?.needsTranslation).toBeUndefined();
        });

        it("makes no call when nothing changed", async () => {
            await setup();

            expect(await presenter.save()).toBe(true);
            expect(updateMenu).not.toHaveBeenCalled();
        });

        it("makes no second call while saving", async () => {
            await setup();
            const pending = deferred<Result<MenuWriteResult, DomainError>>();
            updateMenu.mockReturnValue(pending.promise);

            presenter.updateNode("e", { title: "Contact" });
            const first = presenter.save();
            expect(presenter.vm.saving).toBe(true);
            expect(await presenter.save()).toBe(false);
            expect(updateMenu).toHaveBeenCalledTimes(1);

            pending.resolve(Result.ok(writeResult("main", presenter.vm.tree, {})));
            expect(await first).toBe(true);
            expect(presenter.vm.saving).toBe(false);
        });

        it("keeps the edits and the old token after a transport error", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        message: "Network request failed.",
                        data: null
                    })
                )
            );

            presenter.updateNode("e", { title: "Contact" });
            expect(await presenter.save()).toBe(false);

            expect(notifier.error).toHaveBeenCalledWith("Network request failed.");
            expect(presenter.vm.dirty).toBe(true);
            expect(EditorTree.findNode(presenter.vm.tree, "e")?.title).toBe("Contact");
            expect(presenter.vm.saving).toBe(false);

            echoSave({});
            await presenter.save();
            expect(updateMenu.mock.calls[1][0].token).toEqual(createToken("main"));
        });
    });

    describe("kept forms", () => {
        const PENDING_ROWS = [
            { index: 0, row: { key: "k", fieldId: "title", operator: "eq", filled: false } }
        ];
        const UNFINISHED = { unfinished: ["where"], state: PENDING_ROWS };
        const STATE_ONLY = { unfinished: [], state: PENDING_ROWS };

        it("makes the editor dirty while a node keeps unfinished keys", async () => {
            await setup();
            expect(presenter.vm.dirty).toBe(false);

            presenter.keepForm("e", UNFINISHED);
            expect(presenter.vm.dirty).toBe(true);
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual(["e"]);

            presenter.keepForm("e", null);
            expect(presenter.vm.dirty).toBe(false);
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual([]);
        });

        it("makes the editor dirty for a kept state with pending rows but no unfinished keys, without blocking save or tagging Incomplete", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });

            presenter.keepForm("e", STATE_ONLY);

            expect(presenter.vm.dirty).toBe(true);
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual([]);
            expect(presenter.keptState("e")).toEqual(STATE_ONLY.state);
            expect(await presenter.save()).toBe(true);
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual([]);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("keeps a state without pending rows without making the editor dirty", async () => {
            await setup();

            presenter.keepForm("e", { unfinished: [], state: [] });

            expect(presenter.vm.dirty).toBe(false);
        });

        it("gives the selected node's unfinished keys to the node form", async () => {
            await setup();
            presenter.keepForm("e", UNFINISHED);
            presenter.keepForm("d", STATE_ONLY);

            presenter.select("e");
            expect(presenter.unfinishedKeys).toEqual(["where"]);
            presenter.select("d");
            expect(presenter.unfinishedKeys).toEqual([]);
            presenter.select("e");
            expect(presenter.unfinishedKeys).toEqual(["where"]);
            expect(presenter.keptState("e")).toEqual(UNFINISHED.state);
        });

        it("refuses the save without calling the API, shows the toast and requests the focus", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });
            presenter.updateNode("e", { title: "Contact" });
            presenter.select("e");
            presenter.keepForm("e", UNFINISHED);
            const focusRequest = presenter.nodeFormFocus.focusRequest?.token ?? 0;

            const saved = await presenter.save();

            expect(saved).toBe(false);
            expect(updateMenu).not.toHaveBeenCalled();
            expect(notifier.error).toHaveBeenCalledWith("Fix the errors before saving.");
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(focusRequest + 1);
            expect(presenter.vm.dirty).toBe(true);
            expect(presenter.nodeFormFocus.focusRequest).toEqual({
                target: "e",
                token: focusRequest + 1
            });
        });

        it("selects the first node in tree order and flags every unfinished node on a refused save", async () => {
            await setup();
            presenter.select("a");
            presenter.keepForm("e", UNFINISHED);
            presenter.keepForm("c", UNFINISHED);
            presenter.keepForm("d", STATE_ONLY);

            expect(await presenter.save()).toBe(false);

            expect(presenter.vm.selectedId).toBe("c");
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual(["c", "e"]);
            expect(presenter.vm.expandedIds).toEqual(expect.arrayContaining(["a", "b"]));
            expect(updateMenu).not.toHaveBeenCalled();
        });

        it("drops a node from the flagged ones once its form keeps no unfinished keys", async () => {
            await setup();
            presenter.keepForm("e", UNFINISHED);
            presenter.keepForm("c", UNFINISHED);
            await presenter.save();

            presenter.keepForm("c", STATE_ONLY);

            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual(["e"]);
            expect(presenter.vm.dirty).toBe(true);
        });

        it("does not publish while a node that is not selected keeps unfinished keys", async () => {
            await setup();
            presenter.select("a");
            presenter.keepForm("e", UNFINISHED);

            await presenter.publish();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();
            expect(notifier.error).toHaveBeenCalledWith("Fix the errors before saving.");
            expect(presenter.vm.selectedId).toBe("e");
        });

        it("lists a node with unfinished keys in the unsaved edits", async () => {
            await setup();
            presenter.keepForm("e", UNFINISHED);
            presenter.keepForm("d", STATE_ONLY);

            await presenter.copyUnsavedEdits();

            expect(notifier.copyText).toHaveBeenCalledWith("E — Condition without a value");
        });

        it("names a node without a title by its type in the unsaved edits", async () => {
            await setup({ tree: [node("a"), node("e", [], { title: "" })] });
            presenter.keepForm("e", UNFINISHED);

            await presenter.copyUnsavedEdits();

            expect(notifier.copyText).toHaveBeenCalledWith("Group — Condition without a value");
        });

        it("clears the flagged nodes after a successful save and drops state-only kept forms", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });
            presenter.keepForm("e", UNFINISHED);
            await presenter.save();
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual(["e"]);
            presenter.keepForm("e", STATE_ONLY);
            presenter.updateNode("a", { title: "Start" });

            expect(await presenter.save()).toBe(true);

            expect(updateMenu).toHaveBeenCalledTimes(1);
            expect(presenter.keptState("e")).toBeNull();
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual([]);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("drops a Raw-mode node's rows with the save", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });
            presenter.select("e");
            presenter.keepForm("e", STATE_ONLY);
            presenter.select("a");
            presenter.updateNode("a", { title: "Start" });
            expect(await presenter.save()).toBe(true);

            presenter.select("e");
            expect(presenter.keptState("e")).toBeNull();
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual([]);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("forgets what a node kept when its type changes", async () => {
            await setup();
            presenter.keepForm("e", UNFINISHED);
            await presenter.save();

            presenter.changeNodeType("e", "external");

            expect(presenter.keptState("e")).toBeNull();
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual([]);
            expect(presenter.vm.dirty).toBe(true);
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual([]);
        });

        it("forgets what a removed subtree kept", async () => {
            await setup();
            presenter.keepForm("c", UNFINISHED);
            presenter.keepForm("e", UNFINISHED);

            presenter.deleteNode("a");
            presenter.confirmDeleteNode();

            expect(presenter.keptState("c")).toBeNull();
            expect(["c", "d", "e"].filter(id => presenter.isIncomplete(id))).toEqual(["e"]);
        });

        it("refuses a kept form for a node that is not in the tree", async () => {
            await setup();

            presenter.keepForm("gone", UNFINISHED);

            expect(presenter.keptState("gone")).toBeNull();
            expect(presenter.vm.dirty).toBe(false);
        });

        it("refuses a kept form in read-only", async () => {
            await setup({ revision: "main#0001" });

            presenter.keepForm("e", UNFINISHED);

            expect(presenter.keptState("e")).toBeNull();
            expect(presenter.vm.dirty).toBe(false);
        });

        it("bumps the save attempt on every save, a clean one included", async () => {
            await setup();
            echoSave({ savedOn: SAVED_ON });
            const attempt = presenter.saveAttempt;

            await presenter.save();
            expect(presenter.saveAttempt).toBe(attempt + 1);
            expect(updateMenu).not.toHaveBeenCalled();

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            expect(presenter.saveAttempt).toBe(attempt + 2);
            expect(updateMenu).toHaveBeenCalledTimes(1);
        });

        it("is clean after a reload", async () => {
            await setup();
            presenter.keepForm("e", UNFINISHED);
            await presenter.save();

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.vm.dirty).toBe(false);
            expect(["c", "d", "e"].filter(id => presenter.showsUnfinished(id))).toEqual([]);
            expect(presenter.keptState("e")).toBeNull();
        });
    });

    describe("read-only", () => {
        it("makes no call without canEdit and canPublish", async () => {
            await setup({ canEdit: false, canPublish: false });

            expect(presenter.vm.readOnlyReason).toBe("permission");
            expect(await presenter.save()).toBe(false);
            await presenter.publish();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();
            expect(presenter.vm.publishDisabledReason).toBe(
                "You are not allowed to publish menus."
            );
        });

        it("makes no call in a revision view", async () => {
            await setup({ revision: "main#0001" });

            expect(presenter.vm.readOnlyReason).toBe("revision");
            expect(await presenter.save()).toBe(false);
            await presenter.publish();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();
            expect(presenter.vm.publishDisabledReason).toBe("Open the latest revision to publish.");
        });

        it("makes no call while duplicating", async () => {
            await setup({ duplicating: true });

            expect(presenter.vm.readOnlyReason).toBe("duplicating");
            expect(await presenter.save()).toBe(false);
            await presenter.publish();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();
            expect(presenter.vm.publishDisabledReason).toBe(
                "This menu is being duplicated. You can edit it when duplication finishes."
            );
        });
    });

    describe("validation issues", () => {
        const ISSUES: GatewayValidationIssue[] = [
            { path: "nodes.c.title", nodeId: "c", code: "required", message: "Title is required." },
            { path: "nodes.c.data.url", nodeId: "c", code: "invalid", message: "URL is invalid." },
            {
                path: "nodes.d.extensions.description",
                code: "tooLong",
                message: "Description is too long."
            },
            { path: "nodes.d.children", code: "tooDeep", message: "The menu is too deep." },
            { path: "title", code: "required", message: "The menu needs a title." }
        ];

        const failValidation = (): void => {
            updateMenu.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        code: "NavigationMenus/Menu/ValidationError",
                        message: "Validation failed.",
                        data: { issues: ISSUES }
                    })
                )
            );
        };

        it("maps the issues to nodes and fields and selects the first node", async () => {
            await setup();
            failValidation();

            presenter.updateNode("e", { title: "Contact" });
            expect(await presenter.save()).toBe(false);

            expect(presenter.vm.nodeIssues).toEqual({
                c: {
                    title: "Title is required.",
                    data: { url: "URL is invalid." },
                    extensions: {},
                    overrides: {},
                    other: []
                },
                d: {
                    title: null,
                    data: {},
                    extensions: { description: "Description is too long." },
                    overrides: {},
                    other: ["The menu is too deep."]
                }
            });
            expect(presenter.vm.generalIssues).toEqual([]);
            expect(presenter.vm.menuIssues).toEqual({
                title: "The menu needs a title.",
                settings: {}
            });
            expect(presenter.vm.selectedId).toBe("c");
            expect(presenter.vm.expandedIds).toEqual(["a", "b"]);
            expect(notifier.errorWithAction).toHaveBeenCalledWith(
                "Fix the errors in Menu settings before saving.",
                { text: "Open", onClick: expect.any(Function) }
            );
            expect(presenter.vm.dirty).toBe(true);
        });

        it("clears the issues of a node when it is edited", async () => {
            await setup();
            failValidation();

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            presenter.updateNode("c", { title: "Documentation" });

            expect(Object.keys(presenter.vm.nodeIssues)).toEqual(["d"]);
        });

        it("clears all issues after a successful save", async () => {
            await setup();
            failValidation();

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            echoSave({});
            await presenter.save();

            expect(presenter.vm.nodeIssues).toEqual({});
            expect(presenter.vm.generalIssues).toEqual([]);
        });

        it("asks the form to focus its first field in error when node issues are shown", async () => {
            await setup();
            const before = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            failValidation();

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(before + 1);
        });

        it("opens a node form focus request on the first flagged node of a rejected save", async () => {
            await setup();
            failValidation();
            const before = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            const tokens: Array<number | null> = [];
            const dispose = autorun(() => {
                tokens.push(presenter.nodeFormFocus.focusRequest?.token ?? null);
            });

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            dispose();

            expect(presenter.nodeFormFocus.focusRequest).toEqual({
                target: presenter.vm.selectedId,
                token: before + 1
            });
            expect(tokens).toEqual([null, before + 1]);
        });

        it("drops the node form focus request when the menu loads again", async () => {
            await setup();
            failValidation();
            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            expect(presenter.nodeFormFocus.focusRequest).not.toBeNull();

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
        });

        it("drops the node form focus request on dispose", async () => {
            await setup();
            failValidation();
            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            presenter.dispose();

            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
        });

        it("does not ask for focus when only the menu settings have issues", async () => {
            await setup();
            const before = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            updateMenu.mockResolvedValueOnce(
                Result.fail(
                    new DomainError({
                        code: "NavigationMenus/Menu/ValidationError",
                        message: "Validation failed.",
                        data: {
                            issues: [
                                {
                                    path: "settings.maxDepth",
                                    code: "invalid",
                                    message: "Enter a number."
                                },
                                {
                                    path: "title",
                                    code: "required",
                                    message: "The menu needs a title."
                                }
                            ]
                        }
                    })
                )
            );

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            expect(presenter.vm.menuIssues.title).toBe("The menu needs a title.");
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(before);
        });
    });

    describe("stale", () => {
        it("opens the stale dialog with the unsaved edits", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(
                Result.fail(staleError({ cause: "editor", savedBy: "Jane Doe", savedOn: SAVED_ON }))
            );

            presenter.updateNode("e", { title: "Contact" });
            presenter.updateNode("d", { hidden: true });
            const loaded = createTree();
            const working = presenter.vm.tree;
            await presenter.save();

            const edits = UnsavedEdits.describe({
                loaded,
                working,
                nodeLabel: item => item.title || item.type,
                typeLabel: type => type,
                fieldLabel: fieldId => fieldId
            });
            expect(edits).toHaveLength(2);
            const expected: StaleDialogState = {
                kind: "stale",
                cause: "editor",
                text: StaleSaveText.from({
                    cause: "editor",
                    savedBy: "Jane Doe",
                    savedOn: SAVED_ON,
                    sourceLanguageLabel: null,
                    hasEdits: true
                }),
                edits
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(presenter.vm.dirty).toBe(true);
        });

        it("opens the stale dialog from a publish with the source language of a copy", async () => {
            await setup({ copy: true });
            publishMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "sync" })));

            await presenter.publish();

            expect(presenter.vm.dialog).toEqual({
                kind: "stale",
                cause: "sync",
                text: {
                    title: "This menu changed",
                    description: {
                        before: "Sync updated this menu with changes from English (US). Reload to see the current version, then try again.",
                        time: null,
                        after: ""
                    }
                },
                edits: []
            });
        });

        it("closeStaleDialog closes the dialog and keeps the token stale for the next write", async () => {
            await setup();
            publishMenu.mockResolvedValue(Result.fail(staleError({ cause: "publish" })));

            await presenter.publish();
            expect(presenter.vm.dialog?.kind).toBe("stale");
            presenter.closeStaleDialog();
            expect(presenter.vm.dialog).toBeNull();

            await presenter.publish();
            expect(presenter.vm.dialog?.kind).toBe("stale");
        });

        it("copies the unsaved edits as text", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            await presenter.copyUnsavedEdits();

            const dialog = presenter.vm.dialog;
            if (dialog?.kind !== "stale") {
                throw new Error("Expected the stale dialog.");
            }
            expect(notifier.copyText).toHaveBeenCalledWith(UnsavedEdits.asText(dialog.edits));
            expect(notifier.copyText).toHaveBeenCalledWith("Contact — Title: Contact");
            expect(notifier.success).toHaveBeenCalledWith("Edits copied.");
        });

        it("shows an error and keeps the dialog when the clipboard refuses the copy", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));
            notifier.copyText.mockRejectedValueOnce(new Error("Write permission denied."));

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            const dialog = presenter.vm.dialog;

            await expect(presenter.copyUnsavedEdits()).resolves.toBeUndefined();

            expect(notifier.error).toHaveBeenCalledWith("Couldn't copy your edits.");
            expect(notifier.success).not.toHaveBeenCalledWith("Edits copied.");
            expect(presenter.vm.dialog).toBe(dialog);
            expect(presenter.vm.dialog?.kind).toBe("stale");
        });

        it("shows an error when the clipboard is missing and the copy throws at once", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));
            notifier.copyText.mockImplementationOnce(() => {
                throw new TypeError("navigator.clipboard is undefined");
            });

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            await expect(presenter.copyUnsavedEdits()).resolves.toBeUndefined();

            expect(notifier.error).toHaveBeenCalledWith("Couldn't copy your edits.");
            expect(presenter.vm.dialog?.kind).toBe("stale");
        });

        it("closes the build details when the stale dialog opens", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "editor" })));
            presenter.build.openDetails();

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();

            expect(presenter.vm.dialog?.kind).toBe("stale");
            expect(presenter.build.vm.detailsOpen).toBe(false);
        });

        it("reloads, drops the edits and closes the dialog", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));

            presenter.updateNode("e", { title: "Contact" });
            await presenter.save();
            await presenter.reload();

            expect(getMenu).toHaveBeenCalledTimes(2);
            expect(getMenu).toHaveBeenLastCalledWith("main", "latest");
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.dirty).toBe(false);
            expect(EditorTree.findNode(presenter.vm.tree, "e")?.title).toBe("E");
        });
    });

    describe("publish", () => {
        it("saves first when dirty and publishes the saved revision", async () => {
            await setup();
            echoSave({ latestRevisionId: "main#0003", savedOn: SAVED_ON });
            publishMenu.mockImplementation(async (revisionId: string) =>
                Result.ok(
                    writeResult(
                        "main",
                        presenter.vm.tree,
                        { latestRevisionId: revisionId, publishedRevisionId: revisionId },
                        { id: revisionId, version: 3, status: "published" }
                    )
                )
            );

            presenter.updateNode("e", { title: "Contact" });
            await presenter.publish();

            expect(updateMenu).toHaveBeenCalledTimes(1);
            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(updateMenu.mock.invocationCallOrder[0]).toBeLessThan(
                publishMenu.mock.invocationCallOrder[0]
            );
            expect(publishMenu).toHaveBeenCalledWith(
                "main#0003",
                createToken("main", { latestRevisionId: "main#0003", savedOn: SAVED_ON })
            );
            expect(presenter.vm.status).toBe("published");
            expect(notifier.success).toHaveBeenCalledWith("Menu published.");
            expect(notifier.success).toHaveBeenCalledTimes(1);
        });

        it("tells that the edits were saved when the publish then fails", async () => {
            await setup();
            echoSave({ latestRevisionId: "main#0003", savedOn: SAVED_ON });
            publishMenu.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Boom" })));

            presenter.updateNode("e", { title: "Contact" });
            await presenter.publish();

            expect(notifier.success).toHaveBeenCalledWith("Menu saved.");
        });

        it("does not publish when the save first fails", async () => {
            await setup();
            updateMenu.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Boom" })));

            presenter.updateNode("e", { title: "Contact" });
            await presenter.publish();

            expect(publishMenu).not.toHaveBeenCalled();
            expect(notifier.error).toHaveBeenCalledWith("Boom");
        });

        it("adopts the token and the loaded tree and keeps the working tree", async () => {
            await setup();
            const published = [node("a"), node("e", [], { title: "Contact" })];
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        published,
                        { publishedRevisionId: "main#0002", savedOn: SAVED_ON },
                        { status: "published" }
                    )
                )
            );
            const working = presenter.vm.tree;

            await presenter.publish();

            expect(publishMenu).toHaveBeenCalledWith("main#0002", createToken("main"));
            expect(presenter.vm.status).toBe("published");
            expect(presenter.vm.publishedRevisionId).toBe("main#0002");
            expect(presenter.vm.tree).toBe(working);
            // The loaded tree is the published one, so the kept working tree reads as dirty.
            expect(presenter.vm.dirty).toBe(true);
        });

        it("keeps the loaded tree when the result is not the latest revision", async () => {
            await setup();
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0001" },
                        { id: "main#0001", version: 1, status: "published" }
                    )
                )
            );

            await presenter.publish();

            expect(presenter.vm.dirty).toBe(false);
            expect(presenter.vm.publishedRevisionId).toBe("main#0001");
        });

        it("is refused without canPublish", async () => {
            await setup({ canPublish: false });

            await presenter.publish();

            expect(publishMenu).not.toHaveBeenCalled();
            expect(presenter.vm.publishDisabledReason).toBe(
                "You are not allowed to publish menus."
            );
        });

        it("is refused when clean and the latest revision is published", async () => {
            await setup({ publishedRevisionId: "main#0002" });

            expect(presenter.vm.publishDisabledReason).toBe(
                "Nothing to publish: the latest revision is live."
            );
            await presenter.publish();
            expect(publishMenu).not.toHaveBeenCalled();

            presenter.updateNode("e", { title: "Contact" });
            expect(presenter.vm.publishDisabledReason).toBeNull();
        });

        it("keeps the read of an early build message when the publish resolves after it", async () => {
            await setup();
            const pending = deferred<Result<MenuWriteResult, DomainError>>();
            publishMenu.mockReturnValue(pending.promise);

            const publishing = presenter.publish();
            expect(presenter.vm.building).toBe(true);
            buildMessages.received("group-main");
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(presenter.vm.building).toBe(false);

            pending.resolve(
                Result.ok(
                    writeResult(
                        "main",
                        presenter.vm.tree,
                        { publishedRevisionId: "main#0002" },
                        { status: "published" }
                    )
                )
            );
            await publishing;

            expect(presenter.vm.building).toBe(false);
        });

        it("takes the building mark back with a read when the publish fails", async () => {
            await setup();
            publishMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Publish failed." }))
            );
            getBuildStatus.mockClear();

            await presenter.publish();
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(getBuildStatus).toHaveBeenCalledTimes(1);
            expect(presenter.vm.building).toBe(false);
        });

        it("is refused while saving", async () => {
            await setup();
            const pending = deferred<Result<MenuWriteResult, DomainError>>();
            updateMenu.mockReturnValue(pending.promise);

            presenter.updateNode("e", { title: "Contact" });
            const saving = presenter.save();

            expect(presenter.vm.publishDisabledReason).toBe("Wait for the save to finish.");
            await presenter.publish();
            expect(publishMenu).not.toHaveBeenCalled();

            pending.resolve(Result.ok(writeResult("main", presenter.vm.tree, {})));
            await saving;
        });
    });
});

describe("StaleSaveText", () => {
    it("describes a sync with edits", () => {
        expect(
            StaleSaveText.from({
                cause: "sync",
                savedBy: null,
                savedOn: null,
                sourceLanguageLabel: "English (US)",
                hasEdits: true
            })
        ).toEqual({
            title: "Your changes weren't saved",
            description: {
                before: "Sync updated this menu with changes from English (US). Reload to see the current version. Your unsaved edits are listed below so you can redo them.",
                time: null,
                after: ""
            }
        });
    });

    it("describes an editor save with edits", () => {
        expect(
            StaleSaveText.from({
                cause: "editor",
                savedBy: "Jane Doe",
                savedOn: SAVED_ON,
                sourceLanguageLabel: null,
                hasEdits: true
            })
        ).toEqual({
            title: "Your changes weren't saved",
            description: {
                before: "Jane Doe saved this menu ",
                time: SAVED_ON,
                after: ". Reload to see the current version. Your unsaved edits are listed below so you can redo them."
            }
        });
    });

    it("names someone when savedBy is missing", () => {
        expect(
            StaleSaveText.from({
                cause: "editor",
                savedBy: null,
                savedOn: SAVED_ON,
                sourceLanguageLabel: null,
                hasEdits: true
            }).description.before
        ).toBe("Someone saved this menu ");
    });

    it("describes a publish with edits", () => {
        expect(
            StaleSaveText.from({
                cause: "publish",
                savedBy: null,
                savedOn: null,
                sourceLanguageLabel: null,
                hasEdits: true
            })
        ).toEqual({
            title: "Your changes weren't saved",
            description: {
                before: "This menu was published or unpublished after you opened it. Reload to see the current version. Your unsaved edits are listed below so you can redo them.",
                time: null,
                after: ""
            }
        });
    });

    it("describes each cause without edits", () => {
        expect(
            StaleSaveText.from({
                cause: "sync",
                savedBy: null,
                savedOn: null,
                sourceLanguageLabel: "English (US)",
                hasEdits: false
            })
        ).toEqual({
            title: "This menu changed",
            description: {
                before: "Sync updated this menu with changes from English (US). Reload to see the current version, then try again.",
                time: null,
                after: ""
            }
        });
        expect(
            StaleSaveText.from({
                cause: "editor",
                savedBy: "Jane Doe",
                savedOn: SAVED_ON,
                sourceLanguageLabel: null,
                hasEdits: false
            })
        ).toEqual({
            title: "This menu changed",
            description: {
                before: "Jane Doe saved this menu ",
                time: SAVED_ON,
                after: ". Reload to see the current version, then try again."
            }
        });
        expect(
            StaleSaveText.from({
                cause: "publish",
                savedBy: null,
                savedOn: null,
                sourceLanguageLabel: null,
                hasEdits: false
            })
        ).toEqual({
            title: "This menu changed",
            description: {
                before: "This menu was published or unpublished after you opened it. Reload to see the current version, then try again.",
                time: null,
                after: ""
            }
        });
    });
});

describe("WriteAdoption.adoptsMenu", () => {
    it("is true only when the result is the latest revision", () => {
        expect(WriteAdoption.adoptsMenu(writeResult("main", [], {}))).toBe(true);
        expect(WriteAdoption.adoptsMenu(writeResult("main", [], {}, { id: "main#0001" }))).toBe(
            false
        );
    });
});
