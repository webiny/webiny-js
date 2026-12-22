import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import type { ListPreviewNode } from "~/admin/domain/ListNodePreview.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTreeEdits } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";
import type { MenuIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { MenuDraft } from "~/admin/presentation/MenuEditor/MenuDraft.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { GeneratedRowsPresenter as GeneratedRowsAbstraction } from "~/admin/presentation/MenuEditor/GeneratedRows/abstractions.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import type { NotBuiltMembers } from "~/admin/presentation/MenuEditor/NotBuiltMembers.js";
import { ListPreviewPresenter as Abstraction } from "./abstractions.js";
import { ListPreviewPresenter } from "./ListPreviewPresenter.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

type PreviewResult = Result<ListNodePreview[], DomainError>;

interface IFakeGeneratedVm {
    loadingIds: string[];
}

/** The part of the generated rows the list preview reads and calls. */
interface IFakeGenerated {
    vm: IFakeGeneratedVm;
    previewFor: Mock;
    adopt: Mock;
}

const DEBOUNCE_MS = 600;

const node = (id: string, type: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type,
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children: [],
    ...extra
});

const nodeType = (type: string, expands: boolean): EditorNodeType => ({
    type,
    label: type,
    group: null,
    expands,
    icon: null,
    description: null,
    config: { type },
    overridableSettings: []
});

const NODE_TYPES: EditorNodeType[] = [nodeType("testList", true), nodeType("group", false)];

const previewNodes = (count: number): ListPreviewNode[] =>
    Array.from({ length: count }, (_, index) => ({
        key: `row-${index + 1}`,
        title: `Row ${index + 1}`,
        url: `/row-${index + 1}`,
        reason: null
    }));

const preview = (
    nodeId: string,
    nodes: ListPreviewNode[],
    extra: Partial<ListNodePreview> = {}
): ListNodePreview => ({
    nodeId,
    nodes,
    totalCount: null,
    queryError: null,
    issues: [],
    ...extra
});

const issue = (path: string, code: string, message: string): ListNodePreviewIssue => ({
    path,
    code,
    message
});

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

/** news (list with data), about (group), fresh (list without a title or data). */
const createTree = (): EditorNode[] => [
    node("news", "testList", { data: { modelId: "article" }, children: [node("x", "group")] }),
    node("about", "group"),
    node("fresh", "testList", { title: "" })
];

const BASE_VM: MenuEditorVm = {
    loading: false,
    loadError: null,
    menuId: "main",
    groupId: "group-main",
    title: "Main menu",
    identifier: "main",
    slugLocked: false,
    language: null,
    languageLabel: "Any language",
    status: "draft",
    latestRevisionId: "main#0001",
    publishedRevisionId: null,
    isCopy: false,
    sourceLanguageLabel: null,
    syncMode: null,
    readOnly: false,
    readOnlyReason: null,
    readOnlyActionReason: null,
    viewingRevision: null,
    dirty: false,
    saving: false,
    savingText: null,
    building: false,
    duplicating: false,
    tree: [],
    selectedId: null,
    expandedIds: [],
    nodeTypes: NODE_TYPES,
    nodeFields: { fields: [], layout: [] },
    languageOptions: [],
    search: "",
    filterIds: null,
    moveDisabledReason: null,
    dialog: null,
    publishDisabledReason: null,
    nodeIssues: {},
    fixErrorIds: [],
    incompleteIds: [],
    generalIssues: [],
    menuIssues: { title: null, settings: {} },
    listNodeCount: 0,
    listLimitReached: false,
    canCreate: true,
    canEdit: true,
    canPublish: true,
    canUnpublish: true,
    canDelete: true,
    canDetach: false,
    detachDisabledReason: null,
    canDuplicate: true,
    duplicateDisabledReason: null,
    canDeleteMenu: true,
    deleteMenuDisabledReason: null,
    canReadSettings: true
};

/** An editor host holding only what the list preview reads. */
class FakeEditorHost implements EditorHost {
    notifier: EditorNotifier | null = null;
    tree: EditorNode[] = createTree();
    selectedId: string | null = null;
    canEdit = true;
    expandedIds: string[] = [];
    fakeGenerated: IFakeGenerated = {
        vm: { loadingIds: [] },
        previewFor: vi.fn(() => null),
        adopt: vi.fn()
    };
    /** A real generated rows presenter for the tests that need one. */
    realGenerated: GeneratedRowsAbstraction.Interface | null = null;
    listPreview: Abstraction.Interface;
    // The list preview does not read the menu draft.
    draft = new MenuDraft();
    menuIssues: MenuIssues = { title: null, settings: {} };
    saveWarnings: SettingsWarning[] = [];
    unfinishedKeys: string[] = [];
    // Not read in these tests.
    menuSettings = {} as unknown as MenuSettingsPresenter.Interface;
    // Not read in these tests.
    copyEditor = {} as unknown as CopyEditorPresenter.Interface;

    constructor(listPreview: Abstraction.Interface) {
        this.listPreview = listPreview;
        makeAutoObservable(this, {
            draft: false,
            menuSettings: false,
            copyEditor: false,
            tree: observableRef,
            fakeGenerated: false,
            realGenerated: false,
            listPreview: false
        });
    }

    get generated(): GeneratedRowsAbstraction.Interface {
        return (
            this.realGenerated ??
            (this.fakeGenerated as unknown as GeneratedRowsAbstraction.Interface)
        );
    }

    get vm(): MenuEditorVm {
        return {
            ...BASE_VM,
            tree: this.tree,
            selectedId: this.selectedId,
            expandedIds: this.expandedIds,
            canEdit: this.canEdit
        };
    }

    updateNode(id: string, patch: EditorNodePatch): void {
        this.tree = EditorTreeEdits.updateNode(this.tree, id, patch);
    }

    changeNodeType(): string | null {
        return null;
    }

    isNodeDataUnchanged(): boolean {
        return false;
    }

    nodeBuildIssues(): MenuNodeIssue[] {
        return [];
    }

    identifierChanged(): void {
        // Not used here.
    }

    identifierLocked(): void {
        // Not used here.
    }

    openDuplicate(): void {
        // Not used here.
    }

    readonly notBuiltMembers = { member: () => null } as unknown as NotBuiltMembers;

    select(id: string | null): void {
        this.selectedId = id;
    }

    setTitle(title: string): void {
        this.draft.setTitle(title);
    }

    setMenuSetting(key: string, value: unknown): void {
        this.draft.setSetting(key, value);
    }

    removeMenuSetting(key: string): void {
        this.draft.removeSetting(key);
    }

    // The list preview changes no override.
    overrideChanged(): void {}

    nodeLabel(node: EditorNode): string {
        return node.title || node.type;
    }

    languageLabel(language: string | null): string {
        return language ?? "Any language";
    }
}

describe("ListPreviewPresenter", () => {
    let presenter: Abstraction.Interface;
    let host: FakeEditorHost;
    let previewListNodes: Mock<(menuId: string, nodes: EditorNode[]) => Promise<unknown>>;

    const sentNodes = (call: number): EditorNode[] => previewListNodes.mock.calls[call][1];

    const flush = async (): Promise<void> => {
        await vi.advanceTimersByTimeAsync(0);
    };

    /** Selects the node and asks for its preview, as the widget's "Load preview" does. */
    const selectAndLoad = (id: string): void => {
        host.select(id);
        presenter.load();
    };

    beforeEach(() => {
        vi.useFakeTimers();
        const container = new Container();
        previewListNodes = vi.fn(async (_menuId: string, nodes: EditorNode[]) =>
            Result.ok(nodes.map(item => preview(item.id, previewNodes(2))))
        );
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(ListPreviewPresenter);
        presenter = container.resolve(Abstraction);
        host = new FakeEditorHost(presenter);
        presenter.attach(host);
    });

    afterEach(() => {
        presenter.dispose();
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("is hidden without a selection", () => {
        expect(presenter.vm.visible).toBe(false);
        expect(previewListNodes).not.toHaveBeenCalled();
    });

    describe("on request", () => {
        it("selecting a list node requests nothing and is idle", async () => {
            host.select("news");
            await flush();

            expect(previewListNodes).not.toHaveBeenCalled();
            expect(presenter.vm).toMatchObject({
                visible: true,
                requested: false,
                loading: false,
                rows: [],
                shown: 0,
                failed: false
            });
        });

        it("load requests now and marks the selection requested", async () => {
            host.select("news");
            presenter.load();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(sentNodes(0)).toEqual([{ ...createTree()[0], children: [] }]);
            expect(presenter.vm).toMatchObject({ requested: true, loading: true });

            await flush();
            expect(presenter.vm).toMatchObject({ requested: true, loading: false, shown: 2 });
        });

        it("an edit before load requests nothing", async () => {
            host.select("news");
            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).not.toHaveBeenCalled();
            expect(presenter.vm.requested).toBe(false);
        });

        it("after load, edits request once 600 ms after the last edit", async () => {
            host.select("news");
            presenter.load();
            await flush();
            previewListNodes.mockClear();

            host.updateNode("news", { data: { modelId: "a" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 100);
            host.updateNode("news", { data: { modelId: "ab" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1);
            expect(previewListNodes).not.toHaveBeenCalled();

            await vi.advanceTimersByTimeAsync(1);
            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(sentNodes(0)[0].data).toEqual({ modelId: "ab" });
        });

        it("selecting another node and coming back is idle again", async () => {
            host.select("news");
            presenter.load();
            await flush();

            host.select("fresh");
            host.select("news");
            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: false, rows: [], shown: 0 });
        });

        it("selecting a node the tree loaded shows its rows without a request and is requested", async () => {
            host.expandedIds = ["news"];
            host.fakeGenerated.previewFor.mockReturnValue(preview("news", previewNodes(4)));

            host.select("news");
            await flush();

            expect(previewListNodes).not.toHaveBeenCalled();
            expect(presenter.vm).toMatchObject({ requested: true, shown: 4 });

            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("an edit before the first answer keeps loading until the debounced answer", async () => {
            const first = deferred<PreviewResult>();
            const second = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

            host.select("news");
            presenter.load();
            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1);

            expect(presenter.vm).toMatchObject({ loading: true, shown: 0 });

            await vi.advanceTimersByTimeAsync(1);
            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(presenter.vm.loading).toBe(true);
            first.resolve(Result.ok([preview("news", previewNodes(5))]));
            await flush();
            expect(presenter.vm).toMatchObject({ loading: true, shown: 0 });

            second.resolve(Result.ok([preview("news", previewNodes(2))]));
            await flush();
            expect(presenter.vm).toMatchObject({ loading: false, shown: 2 });
        });

        it("load while a debounced request is pending shows only the newest answer", async () => {
            const first = deferred<PreviewResult>();
            const second = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

            host.select("news");
            presenter.load();
            host.updateNode("news", { data: { modelId: "page" } });
            presenter.load();
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(2);

            second.resolve(Result.ok([preview("news", previewNodes(1))]));
            await flush();
            first.resolve(Result.ok([preview("news", previewNodes(5))]));
            await flush();

            expect(presenter.vm.shown).toBe(1);
            expect(host.fakeGenerated.adopt).toHaveBeenCalledTimes(1);
        });
    });

    it("requests the loaded list node without its children", async () => {
        selectAndLoad("news");
        await flush();

        expect(previewListNodes).toHaveBeenCalledTimes(1);
        const [menuId] = previewListNodes.mock.calls[0];
        expect(menuId).toBe("main");
        expect(sentNodes(0)).toEqual([{ ...createTree()[0], children: [] }]);
        expect(presenter.vm).toMatchObject({
            visible: true,
            loading: false,
            shown: 2,
            total: null,
            failed: false,
            notReady: null,
            issues: [],
            generalIssues: [],
            queryError: null
        });
        expect(presenter.vm.rows.map(row => row.url)).toEqual(["/row-1", "/row-2"]);
    });

    it("is loading while the request runs", async () => {
        const pending = deferred<PreviewResult>();
        previewListNodes.mockReturnValueOnce(pending.promise);

        selectAndLoad("news");
        expect(presenter.vm.loading).toBe(true);
        pending.resolve(Result.ok([preview("news", previewNodes(1))]));
        await flush();

        expect(presenter.vm.loading).toBe(false);
    });

    it("makes no request for a node whose type does not expand", async () => {
        host.select("about");
        await flush();

        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.vm.visible).toBe(false);
    });

    it("makes no request and is hidden without canEdit, also on load", async () => {
        host.canEdit = false;
        host.select("news");
        presenter.load();
        await flush();

        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.vm.visible).toBe(false);
    });

    it("hands each answer to the host's generated rows", async () => {
        host.updateNode("news", { expandPlacement: "inline" });
        const answer = preview("news", previewNodes(3), { totalCount: 30 });
        previewListNodes.mockResolvedValueOnce(Result.ok([answer]));

        selectAndLoad("news");
        await flush();

        expect(host.fakeGenerated.adopt).toHaveBeenCalledWith(
            { ...createTree()[0], expandPlacement: "inline", children: [] },
            answer
        );
    });

    describe("debounce", () => {
        it("requests after a placement change", async () => {
            selectAndLoad("news");
            await flush();
            previewListNodes.mockClear();

            host.updateNode("news", { expandPlacement: "inline" });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(sentNodes(0)[0].expandPlacement).toBe("inline");
        });

        it("requests when the title becomes empty or filled, not for other title edits", async () => {
            selectAndLoad("news");
            await flush();
            previewListNodes.mockClear();

            host.updateNode("news", { title: "Latest news" });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).not.toHaveBeenCalled();

            host.updateNode("news", { title: "" });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(1);

            host.updateNode("news", { title: "N" });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(2);
        });

        it("drops a pending change on selection and requests nothing for the new node", async () => {
            selectAndLoad("news");
            await flush();
            previewListNodes.mockClear();

            host.updateNode("news", { data: { modelId: "b" } });
            host.select("fresh");
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).not.toHaveBeenCalled();
            expect(presenter.vm.requested).toBe(false);
        });
    });

    describe("reuse", () => {
        let generated: GeneratedRowsAbstraction.Interface;

        beforeEach(() => {
            const container = new Container();
            container.registerInstance(PreviewListNodesUseCase, {
                execute: previewListNodes
            } as unknown as PreviewListNodesUseCase.Interface);
            container.register(GeneratedRowsPresenter);
            generated = container.resolve(GeneratedRowsAbstraction);
            host.realGenerated = generated;
        });

        it("reuses the tree's preview of an expanded node without a request", async () => {
            host.expandedIds = ["news"];
            previewListNodes.mockResolvedValueOnce(
                Result.ok([preview("news", previewNodes(4), { totalCount: 12 })])
            );
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 4, total: 12 });
        });

        it("shows the issues of an invalid node from the tree's preview without a request", async () => {
            host.expandedIds = ["news"];
            const issues = [
                issue("nodes.news.data.where.AND.1.region", "invalidData", "Unknown field."),
                issue("nodes.news.data", "queryInvalid", "The query is no longer valid.")
            ];
            previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", [], { issues })]));
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm.issues).toEqual(issues);
            expect(presenter.vm.notReady).toBeNull();
            expect(presenter.vm.generalIssues).toEqual(["The query is no longer valid."]);
            expect(presenter.vm.signal).toEqual({ hasDataIssue: true, hasQueryError: false });
        });

        it("is idle while the node's own tree load runs", async () => {
            host.expandedIds = ["news"];
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(pending.promise);
            const loading = generated.load({
                menuId: "main",
                nodes: [host.tree[0]],
                enabled: true
            });

            host.select("news");
            await flush();

            expect(presenter.vm.requested).toBe(false);
            pending.resolve(Result.ok([preview("news", previewNodes(1))]));
            await loading;
        });

        it("reuses the tree's preview while another node's load runs", async () => {
            host.expandedIds = ["news"];
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(pending.promise);
            const loading = generated.load({
                menuId: "main",
                nodes: [host.tree[2]],
                enabled: true
            });

            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 2 });
            pending.resolve(Result.ok([preview("fresh", previewNodes(1))]));
            await loading;
        });

        it("an edited, expanded node picks up the tree load that lands", async () => {
            host.updateNode("news", { data: { modelId: "page" } });
            host.expandedIds = ["news"];
            host.select("news");
            await flush();
            expect(presenter.vm.requested).toBe(false);

            previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(3))]));
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 3 });
        });

        it("is idle when the tree's preview was sent before an edit", async () => {
            host.expandedIds = ["news"];
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });
            host.updateNode("news", { data: { modelId: "page" } });

            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: false, shown: 0 });
        });

        it("is idle when the generated rows have no entry", async () => {
            host.expandedIds = ["news"];

            host.select("news");
            await flush();

            expect(previewListNodes).not.toHaveBeenCalled();
            expect(presenter.vm.requested).toBe(false);
        });
    });

    it("requests again on load", async () => {
        selectAndLoad("news");
        await flush();

        presenter.load();
        await flush();

        expect(previewListNodes).toHaveBeenCalledTimes(2);
    });

    it("marks a failed request and clears the mark on the next answer", async () => {
        previewListNodes.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network down." }))
        );

        selectAndLoad("news");
        await flush();

        expect(presenter.vm).toMatchObject({ failed: true, loading: false, rows: [] });
        expect(host.fakeGenerated.adopt).not.toHaveBeenCalled();

        presenter.load();
        await flush();
        expect(presenter.vm.failed).toBe(false);
        expect(presenter.vm.rows).toHaveLength(2);
    });

    describe("stale answers", () => {
        it("drops an answer a newer request superseded", async () => {
            const first = deferred<PreviewResult>();
            const second = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

            selectAndLoad("news");
            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            second.resolve(Result.ok([preview("news", previewNodes(1))]));
            await flush();
            first.resolve(Result.ok([preview("news", previewNodes(5))]));
            await flush();

            expect(presenter.vm.shown).toBe(1);
            expect(host.fakeGenerated.adopt).toHaveBeenCalledTimes(1);
        });

        it("drops the answer of a node no longer selected", async () => {
            const first = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(first.promise);

            selectAndLoad("news");
            host.select("about");
            first.resolve(Result.ok([preview("news", previewNodes(5))]));
            await flush();

            expect(presenter.vm.visible).toBe(false);
            expect(presenter.vm.rows).toEqual([]);
            expect(host.fakeGenerated.adopt).not.toHaveBeenCalled();
        });

        it("drops an answer an edit made out of date", async () => {
            const first = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(first.promise);

            selectAndLoad("news");
            host.updateNode("news", { data: { modelId: "page" } });
            first.resolve(Result.ok([preview("news", previewNodes(5))]));
            await flush();

            expect(host.fakeGenerated.adopt).not.toHaveBeenCalled();
            // No answer yet: the widget loads on until the edit's request answers.
            expect(presenter.vm).toMatchObject({ loading: true, shown: 0 });
        });
    });

    describe("reuse follows what the generated entry was sent with", () => {
        let generated: GeneratedRowsAbstraction.Interface;

        beforeEach(() => {
            const container = new Container();
            container.registerInstance(PreviewListNodesUseCase, {
                execute: previewListNodes
            } as unknown as PreviewListNodesUseCase.Interface);
            container.register(GeneratedRowsPresenter);
            generated = container.resolve(GeneratedRowsAbstraction);
            host.realGenerated = generated;
        });

        it("is idle after an edit was adopted and reverted, then the node reselected", async () => {
            selectAndLoad("news");
            await flush();
            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(generated.previewFor(host.tree[0])).not.toBeNull();

            host.updateNode("news", { data: { modelId: "article" } });
            host.select("about");
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(2);

            host.select("news");
            await flush();
            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(presenter.vm.requested).toBe(false);

            presenter.load();
            expect(previewListNodes).toHaveBeenCalledTimes(3);
            expect(sentNodes(2)[0].data).toEqual({ modelId: "article" });
        });

        it("is idle after an empty title was adopted and retyped, then the node reselected", async () => {
            selectAndLoad("news");
            await flush();
            host.updateNode("news", { title: "" });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            host.updateNode("news", { title: "News" });
            host.select("about");
            host.select("news");
            await flush();
            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(presenter.vm.requested).toBe(false);

            presenter.load();
            expect(previewListNodes).toHaveBeenCalledTimes(3);
            expect(sentNodes(2)[0].title).toBe("News");
        });

        it("reuses the entry sent with the node's current input for an expanded node", async () => {
            host.expandedIds = ["news"];
            selectAndLoad("news");
            await flush();
            host.select("about");
            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 2 });
        });

        it("an idle selected node shows the tree's preview when the tree loads it, without a request", async () => {
            host.expandedIds = ["news"];
            host.select("news");
            await flush();
            expect(presenter.vm.requested).toBe(false);

            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 2 });
            expect(host.fakeGenerated.adopt).not.toHaveBeenCalled();

            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(sentNodes(1)[0].data).toEqual({ modelId: "page" });
        });

        it("a tree load that was running at selection is picked up when it lands", async () => {
            host.expandedIds = ["news"];
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(pending.promise);
            const loading = generated.load({
                menuId: "main",
                nodes: [host.tree[0]],
                enabled: true
            });

            host.select("news");
            await flush();
            expect(presenter.vm.requested).toBe(false);

            pending.resolve(Result.ok([preview("news", previewNodes(3))]));
            await loading;

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 3 });
        });

        it("after the widget's own load, a tree load of the node changes nothing", async () => {
            selectAndLoad("news");
            await flush();
            expect(presenter.vm.shown).toBe(2);

            previewListNodes.mockResolvedValueOnce(Result.ok([preview("news", previewNodes(4))]));
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(generated.previewFor(host.tree[0])?.nodes).toHaveLength(4);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 2 });
        });

        it("is idle for a collapsed list node with a selection preview, while another node's load runs", async () => {
            selectAndLoad("news");
            await flush();
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(pending.promise);
            const loading = generated.load({
                menuId: "main",
                nodes: [host.tree[2]],
                enabled: true
            });
            expect(generated.vm.loadingIds).toEqual(["fresh"]);

            host.select("about");
            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(2);
            expect(presenter.vm).toMatchObject({ requested: false, shown: 0 });
            pending.resolve(Result.ok([preview("fresh", previewNodes(1))]));
            await loading;
        });

        it("load, select another, come back is idle and an edit requests nothing", async () => {
            selectAndLoad("news");
            await flush();
            expect(generated.previewFor(host.tree[0])).not.toBeNull();

            host.select("about");
            host.select("news");
            await flush();
            expect(presenter.vm).toMatchObject({ requested: false, shown: 0 });

            host.updateNode("news", { data: { modelId: "page" } });
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("a selected node expanded in the tree with a loaded preview shows it as requested", async () => {
            host.expandedIds = ["news"];
            await generated.load({ menuId: "main", nodes: [host.tree[0]], enabled: true });

            host.select("news");
            await flush();

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(presenter.vm).toMatchObject({ requested: true, shown: 2 });
        });
    });

    describe("dispose and load", () => {
        it("makes no request for a change pending at dispose", async () => {
            selectAndLoad("news");
            await flush();
            host.updateNode("news", { data: { modelId: "page" } });

            presenter.dispose();
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("adopts no answer that arrives after dispose", async () => {
            const pending = deferred<PreviewResult>();
            previewListNodes.mockReturnValueOnce(pending.promise);
            selectAndLoad("news");

            presenter.dispose();
            pending.resolve(Result.ok([preview("news", previewNodes(1))]));
            await flush();

            expect(host.fakeGenerated.adopt).not.toHaveBeenCalled();
        });

        it("makes one call for a load during a pending change", async () => {
            selectAndLoad("news");
            await flush();
            previewListNodes.mockClear();
            host.updateNode("news", { data: { modelId: "page" } });

            presenter.load();
            await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

            expect(previewListNodes).toHaveBeenCalledTimes(1);
            expect(sentNodes(0)[0].data).toEqual({ modelId: "page" });
        });
    });

    it("keeps the last answer's signal while a newer request loads", async () => {
        previewListNodes.mockResolvedValueOnce(
            Result.ok([
                preview("news", [], {
                    queryError: { code: "fieldRemoved", field: "region", message: "Removed." }
                })
            ])
        );
        selectAndLoad("news");
        await flush();
        expect(presenter.vm.signal).toEqual({ hasDataIssue: false, hasQueryError: true });
        expect(presenter.vm.queryError).toBe("Removed.");

        const next = deferred<PreviewResult>();
        previewListNodes.mockReturnValueOnce(next.promise);
        host.updateNode("news", { data: { modelId: "page" } });
        await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);

        expect(presenter.vm.loading).toBe(true);
        expect(presenter.vm.signal).toEqual({ hasDataIssue: false, hasQueryError: true });

        next.resolve(Result.ok([preview("news", previewNodes(1))]));
        await flush();
        expect(presenter.vm.signal).toEqual({ hasDataIssue: false, hasQueryError: false });
    });

    describe("not ready", () => {
        const titleIssue = issue("nodes.fresh.title", "titleRequired", "Title is required.");
        const modelIssue = issue("nodes.fresh.data.modelId", "invalidData", "Pick a model.");

        const answerWith = async (issues: ListNodePreviewIssue[]): Promise<void> => {
            previewListNodes.mockResolvedValueOnce(Result.ok([preview("fresh", [], { issues })]));
            selectAndLoad("fresh");
            await flush();
        };

        it("names title and data for a new list without a title and a model", async () => {
            await answerWith([titleIssue, modelIssue]);

            expect(presenter.vm.notReady).toBe("both");
            expect(presenter.vm.generalIssues).toEqual([]);
        });

        it("names the title for a new list without a title", async () => {
            await answerWith([titleIssue]);

            expect(presenter.vm.notReady).toBe("title");
        });

        it("names the data for a list without a model", async () => {
            await answerWith([modelIssue]);

            expect(presenter.vm.notReady).toBe("data");
        });

        it("is ready when an issue names a data key the node has", async () => {
            host.updateNode("fresh", { data: { modelId: "gone" } });
            await answerWith([titleIssue, modelIssue]);

            expect(presenter.vm.notReady).toBeNull();
            expect(presenter.vm.issues).toEqual([titleIssue, modelIssue]);
        });
    });

    describe("rows", () => {
        it("keeps the first 5 rows and holds every row for the dialog", async () => {
            previewListNodes.mockResolvedValueOnce(
                Result.ok([preview("news", previewNodes(7), { totalCount: 40 })])
            );
            selectAndLoad("news");
            await flush();

            expect(presenter.vm.rows).toHaveLength(5);
            expect(presenter.vm.shown).toBe(7);
            expect(presenter.vm.total).toBe(40);
            expect(presenter.vm.allRows).toHaveLength(7);
            expect(presenter.vm.dialogOpen).toBe(false);

            presenter.openDialog();
            expect(presenter.vm.dialogOpen).toBe(true);
            expect(presenter.vm.rows).toHaveLength(5);
            expect(presenter.vm.allRows).toHaveLength(7);

            presenter.closeDialog();
            expect(presenter.vm.dialogOpen).toBe(false);
        });

        it("names why a row has no URL", async () => {
            previewListNodes.mockResolvedValueOnce(
                Result.ok([
                    preview("news", [
                        { key: "a", title: "A", url: null, reason: "noUrl" },
                        { key: "b", title: "B", url: null, reason: "unsafeUrl" },
                        { key: "c", title: "C", url: "/c", reason: null }
                    ])
                ])
            );
            selectAndLoad("news");
            await flush();

            expect(presenter.vm.rows).toEqual([
                { key: "a", title: "A", url: null, reason: "noUrl" },
                { key: "b", title: "B", url: null, reason: "unsafeUrl" },
                { key: "c", title: "C", url: "/c", reason: null }
            ]);
        });

        it("closes the dialog on another selection", async () => {
            selectAndLoad("news");
            await flush();
            presenter.openDialog();

            host.select("fresh");
            await flush();

            expect(presenter.vm.dialogOpen).toBe(false);
        });
    });
});
