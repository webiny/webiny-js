import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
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
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import type { EditorHost } from "./EditorHost.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

interface ISetupOptions {
    /** The status the load reads; later reads return `BUILT`. */
    build?: MenuBuildStatus;
    /** Opens this older revision instead of the latest. */
    revision?: string;
    /** The latest revision's tree the load reads; `LOADED_TREE` by default. */
    tree?: EditorNode[];
}

const node = (id: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type: "group",
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children
});

const LOADED_TREE: EditorNode[] = [node("a", [node("a1")]), node("b")];
/** What the server has after the build (a sync changed it). */
const REBUILT_TREE: EditorNode[] = [node("a", [node("a1")]), node("b"), node("c")];
const NEWER_LOAD_TREE: EditorNode[] = [node("x")];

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
    }
];

const BUILDING: MenuBuildStatus = {
    building: true,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {},
    targetTitles: {}
};

const BUILT: MenuBuildStatus = {
    ...BUILDING,
    building: false,
    languages: [
        { menuId: "main", language: "en-US", builtAt: "2026-12-05T10:00:00.000Z", error: null }
    ]
};

const createToken = (overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: "main#0002",
    publishedRevisionId: null,
    ...overrides
});

const createDetails = (
    tree: EditorNode[],
    revisionId = "main#0002",
    token: Partial<MenuEditToken> = {}
): MenuDetails => ({
    menu: {
        id: revisionId,
        menuId: "main",
        version: Number(revisionId.split("#")[1]),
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
    token: createToken(token)
});

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

describe("MenuEditorPresenter quiet reload", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock<(menuId: string, nodes: EditorNode[]) => Promise<unknown>>;
    let getMenu: Mock;
    let getMenuBuildStatus: Mock;
    let updateMenu: Mock<(input: UpdateMenuInput) => Promise<unknown>>;
    let publishMenu: Mock;
    let listMenuRevisions: Mock;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();

        getMenu = vi.fn(async (_menuId: string, revision: string) =>
            Result.ok(
                revision === "latest"
                    ? createDetails(options.tree ?? LOADED_TREE)
                    : createDetails([], revision)
            )
        );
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
        getMenuBuildStatus = vi.fn(async () => Result.ok(BUILT));
        getMenuBuildStatus.mockResolvedValueOnce(Result.ok(options.build ?? BUILDING));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(RebuildMenuUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as RebuildMenuUseCase.Interface);
        container.registerInstance(StopMenuBuildUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as StopMenuBuildUseCase.Interface);

        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        publishMenu = vi.fn();
        container.registerInstance(PublishMenuUseCase, {
            execute: publishMenu
        } as unknown as PublishMenuUseCase.Interface);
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

        container.registerInstance(UnpublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as UnpublishMenuUseCase.Interface);
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        listMenuRevisions = vi.fn(async () => Result.ok([]));
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: listMenuRevisions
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
        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        presenter = container.resolve(Abstraction);
        await presenter.load({ menuId: "main", revision: options.revision ?? null });
        // The load's read is done; the next `getMenu` is the quiet reload.
        getMenu.mockClear();
    };

    /** The build message of the menu's group: the status read sees the build end. */
    const pollBuildEnd = async (): Promise<void> => {
        buildMessages.received("group-main");
        await vi.advanceTimersByTimeAsync(0);
    };

    const ids = (): string[] => presenter.vm.tree.map(item => item.id);

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.useFakeTimers();
    });

    afterEach(() => {
        presenter?.dispose();
        vi.useRealTimers();
    });

    it("adopts the latest revision of a clean editor when the build ends, keeping the selection", async () => {
        await setup();
        getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));
        presenter.select("a1");
        expect(presenter.vm.building).toBe(true);

        await pollBuildEnd();

        expect(presenter.vm.building).toBe(false);
        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(getMenu).toHaveBeenCalledWith("main", "latest");
        expect(ids()).toEqual(["a", "b", "c"]);
        expect(presenter.vm.dirty).toBe(false);
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.selectedId).toBe("a1");
        expect(presenter.vm.expandedIds).toEqual(["a"]);
    });

    it("reloads quietly after a build message although no build was shown", async () => {
        await setup({ build: BUILT });
        expect(presenter.vm.building).toBe(false);
        getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));

        await pollBuildEnd();

        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(ids()).toEqual(["a", "b", "c"]);
    });

    it("a quiet reload reads again only the expanded list nodes", async () => {
        const news: EditorNode = { ...node("news"), type: "testList" };
        const posts: EditorNode = { ...node("posts"), type: "testList" };
        const tree = [...LOADED_TREE, news, posts];
        await setup({ tree });
        expect(previewListNodes).not.toHaveBeenCalled();
        presenter.setExpandedIds(["news"]);
        await vi.advanceTimersByTimeAsync(0);
        expect(previewListNodes).toHaveBeenCalledTimes(1);
        previewListNodes.mockClear();
        getMenu.mockResolvedValueOnce(Result.ok(createDetails([...tree, node("c")])));

        await pollBuildEnd();

        expect(ids()).toEqual(["a", "b", "news", "posts", "c"]);
        expect(previewListNodes).toHaveBeenCalledTimes(1);
        expect(previewListNodes).toHaveBeenCalledWith("main", [news]);
    });

    it("a quiet reload drops the generated counts of list nodes whose data changed or that left", async () => {
        const news: EditorNode = { ...node("news"), type: "testList" };
        const posts: EditorNode = { ...node("posts"), type: "testList" };
        const gone: EditorNode = { ...node("gone"), type: "testList" };
        const tree = [...LOADED_TREE, news, posts, gone];
        await setup({ tree });
        previewListNodes.mockImplementation(async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(
                nodes.map(item => ({
                    nodeId: item.id,
                    nodes: [{ key: "k", title: "Row", url: null, reason: null }],
                    totalCount: null,
                    queryError: null,
                    issues: []
                }))
            )
        );
        presenter.setExpandedIds(["news", "posts", "gone"]);
        await vi.advanceTimersByTimeAsync(0);
        presenter.setExpandedIds([]);
        expect(presenter.generated.vm.lastCounts).toEqual({ news: 1, posts: 1, gone: 1 });
        const changedNews: EditorNode = { ...news, data: { limit: 3 } };
        getMenu.mockResolvedValueOnce(
            Result.ok(createDetails([...LOADED_TREE, changedNews, posts]))
        );

        await pollBuildEnd();

        expect(ids()).toEqual(["a", "b", "news", "posts"]);
        expect(presenter.generated.vm.lastCounts).toEqual({ posts: 1 });
    });

    it("does not reload a dirty editor and keeps its edits", async () => {
        await setup();
        presenter.updateNode("b", { title: "Contact" });

        await pollBuildEnd();

        expect(getMenu).not.toHaveBeenCalled();
        expect(presenter.vm.dirty).toBe(true);
        expect(presenter.vm.tree[1].title).toBe("Contact");
    });

    it("does not reload a revision view", async () => {
        await setup({ revision: "main#0001" });
        expect(presenter.vm.viewingRevision).not.toBeNull();

        await pollBuildEnd();

        expect(presenter.vm.building).toBe(false);
        expect(getMenu).not.toHaveBeenCalled();
    });

    it("does not reload while a dialog is open", async () => {
        await setup();
        presenter.openAddNode(null);

        await pollBuildEnd();

        expect(getMenu).not.toHaveBeenCalled();
        expect(presenter.vm.dialog?.kind).toBe("addNode");
    });

    it("runs a skipped reload once, when the editor can take it", async () => {
        await setup();
        getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));
        presenter.openAddNode(null);
        await pollBuildEnd();

        presenter.cancelDialog();
        await vi.advanceTimersByTimeAsync(0);

        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(ids()).toEqual(["a", "b", "c"]);
    });

    it("forgets a skipped reload after a save", async () => {
        await setup();
        updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
            Result.ok({
                menu: createDetails(input.tree).menu,
                token: createToken({ savedOn: "2026-12-05T11:00:00.000Z" }),
                warnings: [],
                syncModeChanged: null
            })
        );
        presenter.updateNode("b", { title: "Contact" });
        await pollBuildEnd();

        await presenter.save();
        await vi.advanceTimersByTimeAsync(0);

        expect(getMenu).not.toHaveBeenCalled();
    });

    it("reads the revisions again when the build ends with the drawer open", async () => {
        await setup();
        await presenter.revisions.show();

        await pollBuildEnd();

        expect(listMenuRevisions).toHaveBeenCalledTimes(2);
    });

    it("changes nothing when the reload read fails", async () => {
        await setup();
        getMenu.mockResolvedValueOnce(Result.fail(new DomainError({ message: "Network error." })));

        await pollBuildEnd();

        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(ids()).toEqual(["a", "b"]);
        expect(presenter.vm.loadError).toBeNull();
        expect(presenter.vm.dirty).toBe(false);
    });

    describe("drops the read result", () => {
        let read: IDeferred<Result<MenuDetails, DomainError>>;

        const holdRead = async (): Promise<void> => {
            await setup();
            read = deferred<Result<MenuDetails, DomainError>>();
            getMenu.mockReturnValueOnce(read.promise);
            await pollBuildEnd();
            expect(getMenu).toHaveBeenCalledTimes(1);
        };

        it("when an edit came meanwhile", async () => {
            await holdRead();
            presenter.updateNode("b", { title: "Contact" });

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(ids()).toEqual(["a", "b"]);
            expect(presenter.vm.tree[1].title).toBe("Contact");
            expect(presenter.vm.dirty).toBe(true);
        });

        it("when a dialog opened meanwhile", async () => {
            await holdRead();
            presenter.openAddNode(null);

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(ids()).toEqual(["a", "b"]);
            expect(presenter.vm.dialog?.kind).toBe("addNode");
        });

        it("when a save started meanwhile", async () => {
            await holdRead();
            const write = deferred<Result<MenuWriteResult, DomainError>>();
            updateMenu.mockReturnValueOnce(write.promise);
            presenter.updateNode("b", { title: "Contact" });
            const saving = presenter.save();
            expect(presenter.vm.saving).toBe(true);

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);
            expect(ids()).toEqual(["a", "b"]);

            const sent = updateMenu.mock.calls[0][0];
            write.resolve(
                Result.ok({
                    menu: createDetails(sent.tree).menu,
                    token: createToken({ savedOn: "2026-12-05T11:00:00.000Z" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );
            await saving;
            expect(ids()).toEqual(["a", "b"]);
            expect(presenter.vm.tree[1].title).toBe("Contact");
        });

        it("when the view went away meanwhile", async () => {
            await holdRead();
            const previews = previewListNodes.mock.calls.length;
            presenter.dispose();

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(ids()).toEqual(["a", "b"]);
            expect(previewListNodes.mock.calls.length).toBe(previews);
        });

        it("when a publish adopted a newer token meanwhile", async () => {
            await holdRead();
            publishMenu.mockImplementationOnce(async () =>
                Result.ok({
                    menu: createDetails(LOADED_TREE).menu,
                    token: createToken({ publishedRevisionId: "main#0002" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );
            await presenter.publish();
            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(presenter.vm.publishedRevisionId).toBe("main#0002");
            // The dropped read is owed, and the next one sees the publish.
            const published = createDetails(LOADED_TREE, "main#0002", {
                publishedRevisionId: "main#0002"
            });
            getMenu.mockResolvedValueOnce(Result.ok(published));

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(ids()).toEqual(["a", "b"]);
            expect(presenter.vm.publishedRevisionId).toBe("main#0002");
            expect(presenter.vm.status).toBe("published");
        });

        it("when the identifier changed meanwhile", async () => {
            await holdRead();
            const host = presenter as unknown as EditorHost;
            const details = createDetails(LOADED_TREE);
            const group = { ...details.group, slug: "footer" };
            host.identifierChanged(group);
            getMenu.mockResolvedValueOnce(Result.ok({ ...details, group }));

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(presenter.vm.identifier).toBe("footer");
            expect(ids()).toEqual(["a", "b"]);
            expect(getMenu).toHaveBeenCalledTimes(2);
        });

        it("when a newer load started meanwhile", async () => {
            await holdRead();
            getMenu.mockResolvedValueOnce(Result.ok(createDetails(NEWER_LOAD_TREE)));
            getMenuBuildStatus.mockResolvedValueOnce(Result.ok(BUILT));
            await presenter.load({ menuId: "main", revision: null });
            expect(ids()).toEqual(["x"]);

            read.resolve(Result.ok(createDetails(REBUILT_TREE)));
            await vi.advanceTimersByTimeAsync(0);

            expect(ids()).toEqual(["x"]);
        });
    });

    it("a load that resets the build presenter does not trigger a quiet reload", async () => {
        await setup();
        expect(presenter.vm.building).toBe(true);
        getMenuBuildStatus.mockResolvedValueOnce(Result.ok(BUILT));

        await presenter.load({ menuId: "main", revision: null });
        await vi.advanceTimersByTimeAsync(120_000);

        // Only the load's own read.
        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(presenter.vm.building).toBe(false);
    });

    it("reloads quietly after the 60 s fallback read when no build message came", async () => {
        await setup();
        getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));

        await vi.advanceTimersByTimeAsync(59_000);
        expect(getMenu).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1000);

        expect(presenter.vm.building).toBe(false);
        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(ids()).toEqual(["a", "b", "c"]);
    });

    it("stops listening and reading on dispose, so no reload follows", async () => {
        await setup();
        presenter.dispose();

        buildMessages.received("group-main");
        await vi.advanceTimersByTimeAsync(120_000);

        expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
        expect(getMenu).not.toHaveBeenCalled();
    });

    describe("publish while building", () => {
        it("is refused with the building reason and makes no call", async () => {
            await setup();
            presenter.updateNode("b", { title: "Contact" });

            expect(presenter.vm.publishDisabledReason).toBe(
                "A build is running. Publish when it finishes."
            );
            await presenter.publish();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();
        });
    });

    describe("build status after writes", () => {
        it("reads the build status after a save; a publish shows building without a read", async () => {
            await setup({ build: BUILT });
            updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
                Result.ok({
                    menu: createDetails(input.tree).menu,
                    token: createToken({ savedOn: "2026-12-05T11:00:00.000Z" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );
            publishMenu.mockImplementation(async () =>
                Result.ok({
                    menu: createDetails(LOADED_TREE).menu,
                    token: createToken({ publishedRevisionId: "main#0002" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );

            presenter.updateNode("b", { title: "Contact" });
            await presenter.save();
            await vi.advanceTimersByTimeAsync(0);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);

            presenter.updateNode("b", { title: "Contact us" });
            await presenter.publish();
            await vi.advanceTimersByTimeAsync(0);
            // Neither the publish nor the save inside it reads it.
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(presenter.vm.building).toBe(true);
        });

        it("a publish shows building, and the build message reloads quietly", async () => {
            await setup({ build: BUILT });
            publishMenu.mockImplementation(async () =>
                Result.ok({
                    menu: createDetails(LOADED_TREE).menu,
                    token: createToken({ publishedRevisionId: "main#0002" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );
            await presenter.publish();
            expect(presenter.vm.building).toBe(true);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
            getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));

            await pollBuildEnd();

            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
            expect(presenter.vm.building).toBe(false);
            expect(getMenu).toHaveBeenCalledTimes(1);
            expect(ids()).toEqual(["a", "b", "c"]);
        });

        it("a save that starts a build reloads quietly when its build message comes", async () => {
            await setup({ build: BUILT });
            updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
                Result.ok({
                    menu: createDetails(input.tree).menu,
                    token: createToken({ savedOn: "2026-12-05T11:00:00.000Z" }),
                    warnings: [],
                    syncModeChanged: null
                })
            );
            getMenuBuildStatus.mockResolvedValueOnce(Result.ok(BUILDING));
            getMenu.mockResolvedValueOnce(Result.ok(createDetails(REBUILT_TREE)));

            presenter.updateNode("b", { title: "Contact" });
            await presenter.save();
            await vi.advanceTimersByTimeAsync(0);
            expect(presenter.vm.building).toBe(true);

            await pollBuildEnd();

            expect(presenter.vm.building).toBe(false);
            expect(getMenu).toHaveBeenCalledTimes(1);
            expect(ids()).toEqual(["a", "b", "c"]);
        });
    });
});
