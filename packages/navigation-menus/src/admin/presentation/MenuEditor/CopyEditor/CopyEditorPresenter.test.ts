import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { observable } from "mobx";
import { observableRef } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTreeEdits } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { NavigationMenuStaleError } from "~/admin/domain/errors.js";
import { NavigationMenuValidationError } from "~/admin/domain/errors.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/abstractions.js";
import type { CopyEditorHost } from "~/admin/presentation/MenuEditor/CopyEditorHost.js";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";
import { CopyEditorPresenter as Abstraction } from "./abstractions.js";
import { CopyEditorPresenter } from "./CopyEditorPresenter.js";

const node = (id: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type: "link",
    title: id,
    data: {},
    extensions: {},
    children: [],
    ...extra
});

// n1, n3, n5, n6 and n7 need translation: five flagged nodes; n2 and n4 are plain.
const flaggedTree = (): EditorNode[] => [
    node("n1", { needsTranslation: true }),
    node("n2", { children: [node("n3", { needsTranslation: true })] }),
    node("n4", { changedBySync: true }),
    node("n5", { needsTranslation: true }),
    node("n6", { needsTranslation: true }),
    node("n7", { needsTranslation: true })
];

const copyItem = (extra: Partial<MenuCopyItem> = {}): MenuCopyItem => ({
    menuId: "copy#0001",
    title: "Main",
    language: "de",
    status: "draft",
    syncMode: "manual",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    changesPending: false,
    flags: { nodes: 7, translated: 2, needsTranslation: 5, missingTranslation: 0 },
    syncError: null,
    ...extra
});

const TOKEN: MenuEditToken = {
    systemStamp: null,
    savedOn: "2026-12-10T10:00:00.000Z",
    latestRevisionId: "copy#0001",
    publishedRevisionId: null
};

interface FakeState {
    vm: Partial<MenuEditorVm>;
    tree: EditorNode[];
    tombstones: EditorNode[];
    copy: MenuCopyItem | null;
    search: Set<string> | null;
    issues: Record<string, MenuNodeIssue[]>;
    vmThrows: boolean;
}

interface FakeHost extends CopyEditorHost {
    state: FakeState;
    select: Mock;
    reveal: Mock;
    patchNodes: Mock;
    copyChanged: Mock;
    copiesRead: Mock<(data: MenuCopiesData) => void>;
    adoptPublish: Mock;
    showWriteError: Mock;
    markBuilding: Mock;
    refresh: Mock;
    error: Mock;
    success: Mock;
}

interface ISyncModeData {
    syncMode: string;
}

describe("CopyEditorPresenter", () => {
    let presenter: Abstraction.Interface;
    let host: FakeHost;
    let getMenu: Mock;
    let getMenuCopies: Mock;
    let changeMenuSyncMode: Mock;
    let syncMenuCopy: Mock;
    let restoreMenuNodes: Mock;

    const flush = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

    const originalDetails = (): MenuDetails =>
        ({
            menu: { tree: [node("o1", { title: "Home" })] }
        }) as unknown as MenuDetails;

    const createHost = (): FakeHost => {
        const plain: FakeState = {
            vm: {
                menuId: "copy",
                isCopy: true,
                viewingRevision: null,
                readOnly: false,
                readOnlyReason: null,
                saving: false,
                dirty: false,
                canEdit: true,
                canPublish: true,
                selectedId: null,
                sourceLanguageLabel: "English"
            },
            tree: flaggedTree(),
            tombstones: [],
            copy: copyItem(),
            search: null,
            issues: {},
            vmThrows: false
        };
        // Observable like the editor's own state, so the presenter's computed values follow it.
        const state = observable(plain, {
            vm: observableRef,
            tree: observableRef,
            tombstones: observableRef,
            copy: observableRef,
            search: observableRef,
            issues: observableRef
        });
        const markBuilding = vi.fn();
        const refresh = vi.fn(async () => undefined);
        const error = vi.fn();
        const success = vi.fn();
        const fake = {
            state,
            get vm(): MenuEditorVm {
                if (state.vmThrows) {
                    throw new Error("host.vm read");
                }
                return state.vm as unknown as MenuEditorVm;
            },
            get tree(): EditorNode[] {
                return state.tree;
            },
            get tombstones(): EditorNode[] {
                return state.tombstones;
            },
            token: TOKEN,
            notifier: { error, success } as unknown as EditorNotifier,
            build: { markBuilding, refresh } as unknown as BuildStatusPresenter.Interface,
            markBuilding,
            refresh,
            error,
            success,
            rootMenuId: () => "root",
            // The record, like the editor's; never the vm.
            isCopy: () => state.vm.isCopy === true,
            copyItem: () => state.copy,
            validationIds: () => new Set<string>(),
            nodeBuildIssues: (id: string) => state.issues[id] ?? [],
            kinds: () => ({ isKnown: () => true, expands: () => false }),
            languageLabel: (language: string | null) => language ?? "Any",
            nodeLabel: (item: EditorNode) => item.title || `Type ${item.type}`,
            shownIds: () => {
                const result = presenter.filter();
                const own = result ? new Set(result.ids) : null;
                if (own === null) {
                    return state.search;
                }
                if (state.search === null) {
                    return own;
                }
                return new Set([...own].filter(id => state.search?.has(id)));
            },
            select: vi.fn((id: string | null) => {
                state.vm = { ...state.vm, selectedId: id };
            }),
            reveal: vi.fn(),
            patchNodes: vi.fn((ids: string[], patch: EditorNodePatch) => {
                let tree = state.tree;
                for (const id of ids) {
                    tree = EditorTreeEdits.updateNode(tree, id, patch);
                }
                state.tree = tree;
            }),
            copyChanged: vi.fn((item: MenuCopyItem) => {
                state.copy = item;
            }),
            copiesRead: vi.fn(),
            adoptPublish: vi.fn(),
            showWriteError: vi.fn()
        };
        return fake as unknown as FakeHost;
    };

    const setup = (): void => {
        const container = new Container();
        getMenu = vi.fn(async () => Result.ok(originalDetails()));
        getMenuCopies = vi.fn(async () =>
            Result.ok({ rootMenuId: "root", root: {}, copies: [copyItem()] })
        );
        changeMenuSyncMode = vi.fn(async (_id: string, syncMode: string) =>
            Result.ok({ syncMode })
        );
        syncMenuCopy = vi.fn(async () => Result.ok(undefined));
        restoreMenuNodes = vi.fn(async () =>
            Result.ok({ menu: {}, token: TOKEN, warnings: [], syncModeChanged: null })
        );
        container.registerInstance(GetMenuUseCase, {
            execute: getMenu
        } as unknown as GetMenuUseCase.Interface);
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: getMenuCopies
        } as unknown as GetMenuCopiesUseCase.Interface);
        container.registerInstance(ChangeMenuSyncModeUseCase, {
            execute: changeMenuSyncMode
        } as unknown as ChangeMenuSyncModeUseCase.Interface);
        container.registerInstance(SyncMenuCopyUseCase, {
            execute: syncMenuCopy
        } as unknown as SyncMenuCopyUseCase.Interface);
        container.registerInstance(RestoreMenuNodesUseCase, {
            execute: restoreMenuNodes
        } as unknown as RestoreMenuNodesUseCase.Interface);
        container.register(CopyEditorPresenter);
        presenter = container.resolve(Abstraction);
        host = createHost();
        presenter.attach(host);
    };

    beforeEach(() => {
        setup();
    });

    describe("view model", () => {
        it("is active only for a copy's latest revision", () => {
            expect(presenter.vm.active).toBe(true);
            expect(presenter.vm.reviewActive).toBe(true);
            expect(presenter.vm.filterItems).toEqual(["all", "flagged", "syncChanged"]);
            host.state.vm = {
                ...host.state.vm,
                viewingRevision: { id: "x", version: 1, status: "published" }
            };
            expect(presenter.vm.active).toBe(false);
            expect(presenter.vm.reviewActive).toBe(false);
            host.state.vm = { ...host.state.vm, viewingRevision: null, isCopy: false };
            expect(presenter.vm.active).toBe(false);
            expect(presenter.vm.editable).toBe(false);
        });

        it("reports progress and flag counts", () => {
            expect(presenter.vm.progress).toEqual({ nodes: 7, translated: 2, percent: 29 });
            expect(presenter.vm.flagCounts).toEqual([
                { text: "Needs translation", variant: "warning-light", count: 5 },
                { text: "Changed by sync", variant: "neutral-muted", count: 1 }
            ]);
        });

        it("notes what each sync mode does", () => {
            const notes: Record<SyncMode, string> = {
                manual: "Syncs only when you use Sync now",
                draft: "Changes from English arrive as a draft",
                publish: "Publishes with the original",
                publishWhenTranslated: "Publishes by itself at 100%"
            };
            const modes: SyncMode[] = ["manual", "draft", "publish", "publishWhenTranslated"];
            for (const mode of modes) {
                host.state.copy = copyItem({ syncMode: mode });
                expect(presenter.vm.modeNote).toBe(notes[mode]);
            }
        });

        it("words the draft note without the source language when it has no label", () => {
            host.state.vm = { ...host.state.vm, sourceLanguageLabel: null };
            host.state.copy = copyItem({ syncMode: "draft" });

            expect(presenter.vm.modeNote).toBe("Changes arrive as a draft");
        });

        it("leaves the progress out without nodes", () => {
            host.state.tree = [];
            expect(presenter.vm.progress).toBeNull();
        });

        it("lists the tombstones with the type label for a node without a title", () => {
            host.state.tombstones = [node("t1", { title: "Old" }), node("t2", { title: "" })];
            expect(presenter.vm.tombstones).toEqual([
                { id: "t1", title: "Old", titleInherited: false, restorePending: false },
                { id: "t2", title: "Type link", titleInherited: true, restorePending: false }
            ]);
        });

        it("lists a restore-pending tombstone from the tree, as after a reload", () => {
            host.state.tombstones = [node("t1", { title: "", restorePending: true })];
            expect(presenter.vm.tombstones).toEqual([
                { id: "t1", title: "Type link", titleInherited: true, restorePending: true }
            ]);
        });

        it("gives the checkable ids empty in a read-only editor", () => {
            expect(presenter.vm.checkableIds).toEqual(["n1", "n3", "n4", "n5", "n6", "n7"]);
            host.state.vm = { ...host.state.vm, readOnly: true, readOnlyReason: "permission" };
            expect(presenter.vm.checkableIds).toEqual([]);
            expect(presenter.vm.editable).toBe(false);
        });
    });

    describe("an original", () => {
        // A Broken node and a stale translation flag the original does not count.
        const showOriginal = (): void => {
            host.state.vm = { ...host.state.vm, isCopy: false, sourceLanguageLabel: null };
            host.state.copy = null;
            host.state.tree = [
                node("a"),
                node("b", { needsTranslation: true }),
                node("c", { children: [node("d")] })
            ];
            host.state.issues = { d: [{ code: "notLive" }] };
        };

        beforeEach(() => {
            showOriginal();
        });

        it("is in review mode without the copy editor", () => {
            expect(presenter.vm.reviewActive).toBe(true);
            expect(presenter.vm.active).toBe(false);
            expect(presenter.vm.editable).toBe(false);
        });

        it("counts only the shared flag kinds and has no progress, mode note or checkboxes", () => {
            expect(presenter.vm.flagCounts).toEqual([
                { text: "Broken", variant: "destructive-light", count: 1 }
            ]);
            expect(presenter.vm.progress).toBeNull();
            expect(presenter.vm.modeNote).toBeNull();
            expect(presenter.vm.syncMode).toBeNull();
            expect(presenter.vm.checkableIds).toEqual([]);
            expect(presenter.vm.selectAllCount).toBeNull();
        });

        it("offers All and Flagged only", () => {
            expect(presenter.vm.filterItems).toEqual(["all", "flagged"]);
            presenter.setFilter("syncChanged");
            expect(presenter.vm.filter).toBe("all");
            expect(presenter.filter()).toBeNull();
        });

        it("filters to the flagged nodes", () => {
            host.state.tree = [node("a"), node("b"), node("c", { children: [node("d")] })];
            host.state.issues = { d: [{ code: "notLive" }], a: [{ code: "urlNotBuilt" }] };
            presenter.setFilter("flagged");
            expect(presenter.vm.filter).toBe("flagged");
            expect(presenter.filter()?.matchIds).toEqual(["a", "d"]);
            expect(host.reveal).toHaveBeenCalledWith(["c"]);
        });

        it("walks the flagged nodes and reports the position", () => {
            host.state.tree = [node("a"), node("c", { children: [node("d")] })];
            host.state.issues = { a: [{ code: "notLive" }], d: [{ code: "notLive" }] };
            presenter.selectFlagged("next");
            expect(host.select).toHaveBeenLastCalledWith("a");
            presenter.selectFlagged("next");
            expect(host.select).toHaveBeenLastCalledWith("d");
            presenter.selectFlagged("previous");
            expect(host.select).toHaveBeenLastCalledWith("a");
            expect(presenter.vm.flaggedPosition).toEqual({ index: 1, total: 2 });
            expect(presenter.vm.nextFlaggedDisabledReason).toBeNull();
        });

        it("ignores the copy-only flags a detached copy still carries", () => {
            host.state.tree = [
                node("a", { needsTranslation: true }),
                node("b", { movedBySync: true })
            ];
            host.state.issues = {};
            host.state.vm = { ...host.state.vm, selectedId: "a" };

            expect(presenter.vm.flagCounts).toEqual([]);
            expect(presenter.vm.nextFlaggedDisabledReason).toBe("No flagged nodes.");
            expect(presenter.vm.flaggedPosition).toEqual({ index: null, total: 0 });
            presenter.selectFlagged("next");
            expect(host.select).not.toHaveBeenCalled();
            presenter.setFilter("flagged");
            expect(presenter.filter()?.matchIds).toEqual([]);
        });

        it("offers no marks and refuses them", () => {
            presenter.markTranslated(["b"]);
            expect(host.patchNodes).not.toHaveBeenCalled();
            expect(presenter.marksFor("b")).toEqual({
                canMarkTranslated: false,
                canMarkReviewed: false
            });
        });

        it("is not in review mode in a revision view", () => {
            host.state.vm = {
                ...host.state.vm,
                viewingRevision: { id: "x", version: 1, status: "published" }
            };
            expect(presenter.vm.reviewActive).toBe(false);
            expect(presenter.vm.flagCounts).toEqual([]);
            presenter.selectFlagged("next");
            presenter.setFilter("flagged");
            expect(host.select).not.toHaveBeenCalled();
            expect(presenter.vm.filter).toBe("all");
        });
    });

    describe("filter", () => {
        it("returns the review's result, reveals the ancestors and never reads the host vm", () => {
            host.state.tree = [node("p", { children: [node("c", { needsTranslation: true })] })];
            presenter.setFilter("flagged");
            const result = presenter.filter();
            expect(result?.ids).toEqual(["p", "c"]);
            expect(host.reveal).toHaveBeenCalledWith(["p"]);
            expect(presenter.vm.mutedIds).toEqual(["p"]);
            host.state.vmThrows = true;
            expect(() => presenter.filter()).not.toThrow();
            expect(presenter.filter()?.matchIds).toEqual(["c"]);
        });

        it("moves a selected node outside the result to the next shown flagged node", () => {
            host.state.vm = { ...host.state.vm, selectedId: "n4" };
            presenter.setFilter("flagged");
            expect(host.select).toHaveBeenCalledWith("n5");
        });

        it("clears the selection when no shown match follows", () => {
            host.state.vm = { ...host.state.vm, selectedId: "n2" };
            host.state.tree = [node("n1", { needsTranslation: true }), node("n2")];
            presenter.setFilter("flagged");
            expect(host.select).toHaveBeenCalledWith(null);
        });

        it("keeps a selected node that stays shown", () => {
            host.state.vm = { ...host.state.vm, selectedId: "n5" };
            presenter.setFilter("flagged");
            expect(host.select).not.toHaveBeenCalled();
        });

        it("skips matches the search hides", () => {
            host.state.search = new Set(["n4", "n6"]);
            host.state.vm = { ...host.state.vm, selectedId: "n4" };
            presenter.setFilter("flagged");
            expect(host.select).toHaveBeenCalledWith("n6");
        });
    });

    describe("selectFlagged", () => {
        const selectedAfter = (direction: "next" | "previous", from: string | null): string => {
            host.state.vm = { ...host.state.vm, selectedId: from };
            presenter.selectFlagged(direction);
            return host.select.mock.calls[host.select.mock.calls.length - 1][0];
        };

        it("walks the flagged nodes in order and wraps", () => {
            expect(selectedAfter("next", null)).toBe("n1");
            expect(selectedAfter("next", "n1")).toBe("n3");
            expect(selectedAfter("next", "n7")).toBe("n1");
        });

        it("picks the next flagged node in display order from an unflagged selection", () => {
            expect(selectedAfter("next", "n2")).toBe("n3");
            expect(selectedAfter("next", "n4")).toBe("n5");
        });

        it("mirrors that for previous", () => {
            expect(selectedAfter("previous", null)).toBe("n7");
            expect(selectedAfter("previous", "n3")).toBe("n1");
            expect(selectedAfter("previous", "n1")).toBe("n7");
            expect(selectedAfter("previous", "n4")).toBe("n3");
        });

        it("skips nodes the search hides", () => {
            host.state.search = new Set(["n1", "n6"]);
            expect(selectedAfter("next", "n1")).toBe("n6");
            expect(selectedAfter("next", "n6")).toBe("n1");
        });

        it("selects nothing when no shown node is flagged", () => {
            host.state.search = new Set(["n2"]);
            presenter.selectFlagged("next");
            expect(host.select).not.toHaveBeenCalled();
            expect(presenter.vm.nextFlaggedDisabledReason).toBe("No flagged nodes.");
        });

        it("reports the position of the selected node among the flagged ones", () => {
            expect(presenter.vm.nextFlaggedDisabledReason).toBeNull();
            host.state.vm = { ...host.state.vm, selectedId: "n3" };
            expect(presenter.vm.flaggedPosition).toEqual({ index: 2, total: 5 });
            host.state.vm = { ...host.state.vm, selectedId: "n4" };
            expect(presenter.vm.flaggedPosition).toEqual({ index: null, total: 5 });
        });
    });

    describe("selection", () => {
        it("ignores ids that are not checkable", () => {
            presenter.toggleSelected("n2");
            presenter.toggleSelected("missing");
            expect(presenter.vm.selectedIds).toEqual([]);
        });

        it("toggles in display order", () => {
            presenter.toggleSelected("n5");
            presenter.toggleSelected("n1");
            expect(presenter.vm.selectedIds).toEqual(["n1", "n5"]);
            presenter.toggleSelected("n5");
            expect(presenter.vm.selectedIds).toEqual(["n1"]);
            presenter.clearSelection();
            expect(presenter.vm.selectedIds).toEqual([]);
        });

        it("selects only the checkable shown ids of the Flagged result", () => {
            presenter.setFilter("flagged");
            expect(presenter.vm.selectAllCount).toBe(5);
            host.state.search = new Set(["n1", "n2", "n3", "n4"]);
            expect(presenter.vm.selectAllCount).toBe(2);
            presenter.selectAllShown();
            expect(presenter.vm.selectedIds).toEqual(["n1", "n3"]);
        });

        it("has no select all without a filter", () => {
            expect(presenter.vm.selectAllCount).toBeNull();
            presenter.selectAllShown();
            expect(presenter.vm.selectedIds).toEqual([]);
        });

        it("drops a checked node that left the host tree", () => {
            presenter.toggleSelected("n5");
            presenter.toggleSelected("n6");
            host.state.tree = host.state.tree.filter(item => item.id !== "n5");
            expect(presenter.vm.selectedIds).toEqual(["n6"]);
        });
    });

    describe("marks", () => {
        it("patches once with the ids that need translation", () => {
            presenter.markTranslated(["n1", "n2", "n4", "n5"]);
            expect(host.patchNodes).toHaveBeenCalledTimes(1);
            expect(host.patchNodes).toHaveBeenCalledWith(["n1", "n5"], {
                needsTranslation: false
            });
        });

        it("patches the sync flags for a review", () => {
            presenter.markReviewed(["n1", "n4"]);
            expect(host.patchNodes).toHaveBeenCalledTimes(1);
            expect(host.patchNodes).toHaveBeenCalledWith(["n4"], {
                changedBySync: false,
                movedBySync: false
            });
        });

        it("does nothing when no id applies", () => {
            presenter.markTranslated(["n2"]);
            presenter.markReviewed(["n1"]);
            expect(host.patchNodes).not.toHaveBeenCalled();
        });

        it("is refused when not editable", () => {
            host.state.vm = { ...host.state.vm, readOnly: true, readOnlyReason: "permission" };
            presenter.markTranslated(["n1"]);
            presenter.markReviewed(["n4"]);
            host.state.vm = { ...host.state.vm, readOnly: false, saving: true };
            presenter.markTranslated(["n1"]);
            expect(host.patchNodes).not.toHaveBeenCalled();
        });

        it("tells which marks the selection allows", () => {
            presenter.toggleSelected("n4");
            expect(presenter.vm.canMarkTranslated).toBe(false);
            expect(presenter.vm.canMarkReviewed).toBe(true);
            presenter.toggleSelected("n1");
            expect(presenter.vm.canMarkTranslated).toBe(true);
        });

        it("tells which marks one node offers", () => {
            expect(presenter.marksFor("n1")).toEqual({
                canMarkTranslated: true,
                canMarkReviewed: false
            });
            expect(presenter.marksFor("n4")).toEqual({
                canMarkTranslated: false,
                canMarkReviewed: true
            });
            expect(presenter.marksFor("missing")).toEqual({
                canMarkTranslated: false,
                canMarkReviewed: false
            });
            host.state.vm = { ...host.state.vm, saving: true };
            expect(presenter.marksFor("n1")).toEqual({
                canMarkTranslated: false,
                canMarkReviewed: false
            });
        });

        it("selects the next shown flagged node after the last flag goes, under Flagged", () => {
            presenter.setFilter("flagged");
            host.select.mockClear();
            host.state.vm = { ...host.state.vm, selectedId: "n5" };
            presenter.markTranslated(["n5"]);
            expect(host.select).toHaveBeenCalledWith("n6");
        });

        it("clears the selection when the marked node was the last match", () => {
            host.state.tree = [node("n1", { needsTranslation: true })];
            presenter.setFilter("flagged");
            host.select.mockClear();
            host.state.vm = { ...host.state.vm, selectedId: "n1" };
            presenter.markTranslated(["n1"]);
            expect(host.select).toHaveBeenCalledWith(null);
        });

        it("selects the next sync-changed node after a review, under Changed by sync", () => {
            host.state.tree = [
                node("a", { changedBySync: true }),
                node("b"),
                node("c", { movedBySync: true })
            ];
            presenter.setFilter("syncChanged");
            host.select.mockClear();
            host.state.vm = { ...host.state.vm, selectedId: "a" };
            presenter.markReviewed(["a"]);
            expect(host.select).toHaveBeenCalledWith("c");
        });

        it("leaves the selection alone without a filter", () => {
            host.state.vm = { ...host.state.vm, selectedId: "n1" };
            presenter.markTranslated(["n1"]);
            expect(host.select).not.toHaveBeenCalled();
        });
    });

    describe("original titles", () => {
        it("reads the published original once on start", async () => {
            presenter.start();
            await flush();
            expect(getMenu).toHaveBeenCalledTimes(1);
            expect(getMenu).toHaveBeenCalledWith("root", "published");
            expect(presenter.vm.originalTitles.titleOf("o1")).toBe("Home");
            expect(presenter.vm.sourceLanguageLabel).toBe("English");
        });

        it("leaves the titles empty when the read fails", async () => {
            getMenu.mockResolvedValueOnce(Result.fail(DomainError.from(new Error("nope"))));
            presenter.start();
            await flush();
            expect(presenter.vm.originalTitles.titleOf("o1")).toBeNull();
        });

        it("empties the titles when a read after a tree reload fails", async () => {
            presenter.start();
            await flush();
            getMenu.mockResolvedValueOnce(Result.fail(DomainError.from(new Error("nope"))));
            presenter.treeReloaded();
            await flush();
            expect(presenter.vm.originalTitles.titleOf("o1")).toBeNull();
        });

        it("drops a late answer after reset", async () => {
            presenter.start();
            presenter.reset();
            await flush();
            expect(presenter.vm.originalTitles.titleOf("o1")).toBeNull();
        });

        it("reads again when the tree was reloaded", async () => {
            presenter.start();
            await flush();
            presenter.treeReloaded();
            await flush();
            expect(getMenu).toHaveBeenCalledTimes(2);
        });

        it("resets the filter and the selection on start", () => {
            presenter.setFilter("flagged");
            presenter.toggleSelected("n1");
            presenter.start();
            expect(presenter.vm.filter).toBe("all");
            expect(presenter.vm.selectedIds).toEqual([]);
        });
    });

    describe("sync mode", () => {
        it("changes the mode and tells the host", async () => {
            await presenter.setSyncMode("draft");
            expect(changeMenuSyncMode).toHaveBeenCalledWith("copy", "draft");
            expect(host.copyChanged).toHaveBeenCalledWith(copyItem({ syncMode: "draft" }));
            expect(presenter.vm.syncMode?.busy).toBe(false);
            expect(presenter.vm.syncMode?.syncing).toBe(false);
        });

        it("toasts a failure and keeps the mode", async () => {
            changeMenuSyncMode.mockResolvedValueOnce(
                Result.fail(DomainError.from(new Error("Mode failed")))
            );
            await presenter.setSyncMode("draft");
            expect(host.error).toHaveBeenCalledWith("Mode failed");
            expect(host.copyChanged).not.toHaveBeenCalled();
            expect(presenter.vm.syncMode?.value).toBe("manual");
        });

        it("drops an answer after reset", async () => {
            const pending = presenter.setSyncMode("draft");
            presenter.reset();
            await pending;
            expect(host.copyChanged).not.toHaveBeenCalled();
        });

        it("marks the build before the request and the copy pending after it", async () => {
            const order: string[] = [];
            host.markBuilding.mockImplementation(() => order.push("build"));
            syncMenuCopy.mockImplementation(async () => {
                order.push("request");
                return Result.ok(undefined);
            });
            await presenter.syncNow();
            expect(order).toEqual(["build", "request"]);
            expect(syncMenuCopy).toHaveBeenCalledWith("copy");
            expect(host.copyChanged).toHaveBeenCalledWith(copyItem({ syncPending: true }));
        });

        it("is syncing, not just busy, while Sync now runs; a mode change is not syncing", async () => {
            let finish: (value: Result<undefined, DomainError>) => void = () => undefined;
            syncMenuCopy.mockImplementationOnce(
                () => new Promise<Result<undefined, DomainError>>(resolve => (finish = resolve))
            );
            const pending = presenter.syncNow();
            expect(presenter.vm.syncMode?.syncing).toBe(true);
            expect(presenter.vm.syncMode?.busy).toBe(true);
            finish(Result.ok(undefined));
            await pending;
            expect(presenter.vm.syncMode?.syncing).toBe(false);
            expect(presenter.vm.syncMode?.busy).toBe(false);
        });

        it("is not syncing while a mode change runs", async () => {
            let finish: (value: Result<ISyncModeData, DomainError>) => void = () => undefined;
            changeMenuSyncMode.mockImplementationOnce(
                () => new Promise<Result<ISyncModeData, DomainError>>(resolve => (finish = resolve))
            );
            const pending = presenter.setSyncMode("draft");
            expect(presenter.vm.syncMode?.busy).toBe(true);
            expect(presenter.vm.syncMode?.syncing).toBe(false);
            finish(Result.ok({ syncMode: "draft" }));
            await pending;
        });

        it("clears syncing when the sync fails", async () => {
            syncMenuCopy.mockResolvedValueOnce(Result.fail(DomainError.from(new Error("No"))));
            await presenter.syncNow();
            expect(presenter.vm.syncMode?.syncing).toBe(false);
        });

        it("refreshes the build and toasts when the sync fails", async () => {
            syncMenuCopy.mockResolvedValueOnce(
                Result.fail(DomainError.from(new Error("Sync failed")))
            );
            await presenter.syncNow();
            expect(host.error).toHaveBeenCalledWith("Sync failed");
            expect(host.refresh).toHaveBeenCalledTimes(1);
            expect(host.copyChanged).not.toHaveBeenCalled();
        });

        it("reads the copies once when the build ends and frees Sync now", async () => {
            await presenter.syncNow();
            expect(presenter.vm.syncMode?.syncNowDisabledReason).toBe(
                "A sync is already requested."
            );
            presenter.buildEnded();
            await flush();
            expect(getMenuCopies).toHaveBeenCalledTimes(1);
            expect(getMenuCopies).toHaveBeenCalledWith("copy");
            const data = host.copiesRead.mock.calls[0][0];
            host.state.copy = data.copies[0];
            expect(presenter.vm.syncMode?.syncNowDisabledReason).toBeNull();
        });

        it("reads the copies again when a sync started after the read", async () => {
            let answer: () => void = () => undefined;
            const data = await getMenuCopies();
            getMenuCopies.mockClear();
            getMenuCopies.mockReturnValueOnce(
                new Promise(resolve => {
                    answer = () => resolve(data);
                })
            );
            presenter.buildEnded();
            await presenter.syncNow();
            answer();
            await flush();

            expect(getMenuCopies).toHaveBeenCalledTimes(2);
            expect(host.copiesRead).toHaveBeenCalledTimes(1);
        });

        it("reads again on a mode change and drops the older of two reads", async () => {
            let answer: () => void = () => undefined;
            const data = await getMenuCopies();
            getMenuCopies.mockClear();
            getMenuCopies.mockReturnValueOnce(
                new Promise(resolve => {
                    answer = () => resolve(data);
                })
            );
            presenter.buildEnded();
            presenter.buildEnded();
            await flush();
            answer();
            await flush();
            expect(host.copiesRead).toHaveBeenCalledTimes(1);

            getMenuCopies.mockClear();
            presenter.buildEnded();
            host.state.vm = { ...host.state.vm, syncMode: "draft" };
            await flush();

            expect(getMenuCopies).toHaveBeenCalledTimes(2);
            expect(host.copiesRead).toHaveBeenCalledTimes(2);
        });

        it("drops answers that arrive after reset", async () => {
            const sync = presenter.syncNow();
            presenter.buildEnded();
            presenter.reset();
            await sync;
            await flush();
            expect(host.copyChanged).not.toHaveBeenCalled();
            expect(host.copiesRead).not.toHaveBeenCalled();
        });

        it("disables Sync now on a dirty copy, never the Select or its options", () => {
            host.state.vm = { ...host.state.vm, dirty: true };
            const mode = presenter.vm.syncMode;
            expect(mode?.disabled).toBe(false);
            expect(mode?.syncNowDisabledReason).toBe("Save or discard your changes first.");
            expect(mode?.note).toBe("Publishing modes need your changes saved first.");
        });

        it("sends nothing when a publishing mode is picked on a dirty copy", async () => {
            host.state.vm = { ...host.state.vm, dirty: true };
            await presenter.setSyncMode("publish");
            expect(changeMenuSyncMode).not.toHaveBeenCalled();
            expect(host.copyChanged).not.toHaveBeenCalled();
            expect(presenter.vm.syncMode?.value).toBe("manual");
            await presenter.setSyncMode("draft");
            expect(changeMenuSyncMode).toHaveBeenCalledWith("copy", "draft");
        });

        it("disables the Select and Sync now without canEdit", () => {
            host.state.vm = { ...host.state.vm, canEdit: false };
            expect(presenter.vm.syncMode?.disabled).toBe(true);
            expect(presenter.vm.syncMode?.syncNowDisabledReason).toBe(
                "You are not allowed to edit menus."
            );
        });

        it("disables the publishing options without canPublish and sends nothing", async () => {
            host.state.vm = { ...host.state.vm, canPublish: false };
            const options = presenter.vm.syncMode?.options ?? [];
            const disabled = options.filter(item => item.disabled).map(item => item.value);
            expect(disabled).toEqual(["publish", "publishWhenTranslated"]);
            expect(presenter.vm.syncMode?.disabled).toBe(false);
            expect(presenter.vm.syncMode?.note).toBe(
                "You can't publish menus, so publishing modes are off."
            );
            await presenter.setSyncMode("publish");
            expect(changeMenuSyncMode).not.toHaveBeenCalled();
        });

        it("gives the permission note when also dirty", () => {
            host.state.vm = { ...host.state.vm, canPublish: false, dirty: true };
            expect(presenter.vm.syncMode?.note).toBe(
                "You can't publish menus, so publishing modes are off."
            );
        });

        it("lets the read-only reason win", () => {
            host.state.vm = {
                ...host.state.vm,
                readOnly: true,
                readOnlyReason: "duplicating",
                dirty: true
            };
            const mode = presenter.vm.syncMode;
            expect(presenter.vm.readOnlyReason).toBe(
                "This menu is being duplicated. You can edit it when duplication finishes."
            );
            expect(mode?.disabled).toBe(true);
            expect(mode?.note).toBe(presenter.vm.readOnlyReason);
            expect(mode?.syncNowDisabledReason).toBe(presenter.vm.readOnlyReason);
            expect(presenter.vm.restoreDisabledReason).toBe(presenter.vm.readOnlyReason);
        });

        it("disables the controls while saving, without a reason", () => {
            host.state.vm = { ...host.state.vm, saving: true };
            expect(presenter.vm.editable).toBe(false);
            expect(presenter.vm.syncMode?.disabled).toBe(true);
            expect(presenter.vm.readOnlyReason).toBeNull();
        });

        it("refuses Sync now and a mode change when not editable", async () => {
            host.state.vm = { ...host.state.vm, readOnly: true, readOnlyReason: "duplicating" };
            await presenter.syncNow();
            await presenter.setSyncMode("draft");
            expect(syncMenuCopy).not.toHaveBeenCalled();
            expect(changeMenuSyncMode).not.toHaveBeenCalled();
        });
    });

    describe("restore", () => {
        beforeEach(() => {
            host.state.tombstones = [node("t1", { title: "Old" }), node("t2", { title: "Gone" })];
        });

        it("is disabled while dirty", async () => {
            host.state.vm = { ...host.state.vm, dirty: true };
            expect(presenter.vm.restoreDisabledReason).toBe("Save or discard your changes first.");
            await presenter.restore(["t1"]);
            expect(restoreMenuNodes).not.toHaveBeenCalled();
        });

        it("marks the build, restores all ids once and adopts the result", async () => {
            const order: string[] = [];
            host.markBuilding.mockImplementation(() => order.push("build"));
            restoreMenuNodes.mockImplementation(async () => {
                order.push("request");
                return Result.ok({ menu: {}, token: TOKEN, warnings: [], syncModeChanged: null });
            });
            await presenter.restore(["t1", "t2"]);
            expect(order).toEqual(["build", "request"]);
            expect(restoreMenuNodes).toHaveBeenCalledTimes(1);
            expect(restoreMenuNodes).toHaveBeenCalledWith({
                menuId: "copy",
                nodeIds: ["t1", "t2"],
                token: TOKEN
            });
            expect(host.adoptPublish).toHaveBeenCalledTimes(1);
            expect(host.copyChanged).toHaveBeenCalledWith(copyItem({ syncPending: true }));
            expect(host.success).toHaveBeenCalledWith("2 nodes are restored with the next sync.");
        });

        it("names the node when one is restored", async () => {
            await presenter.restore(["t1"]);
            expect(host.success).toHaveBeenCalledWith("Old is restored with the next sync.");
        });

        it("opens the stale dialog on Stale", async () => {
            const error = new NavigationMenuStaleError({ cause: "editor" });
            restoreMenuNodes.mockResolvedValueOnce(Result.fail(error));
            await presenter.restore(["t1"]);
            expect(host.showWriteError).toHaveBeenCalledWith(error);
            expect(host.refresh).toHaveBeenCalledTimes(1);
            expect(host.adoptPublish).not.toHaveBeenCalled();
            expect(host.error).not.toHaveBeenCalled();
        });

        it("handles a Stale answer before the refresh, and never after a reset", async () => {
            const error = new NavigationMenuStaleError({ cause: "editor" });
            restoreMenuNodes.mockResolvedValueOnce(Result.fail(error));
            let release: () => void = () => undefined;
            host.refresh.mockImplementationOnce(
                () =>
                    new Promise<undefined>(done => {
                        release = () => done(undefined);
                    })
            );
            const pending = presenter.restore(["t1"]);
            await flush();
            expect(host.showWriteError).toHaveBeenCalledTimes(1);
            presenter.reset();
            release();
            await pending;
            expect(host.showWriteError).toHaveBeenCalledTimes(1);
            expect(host.error).not.toHaveBeenCalled();
        });

        it("drops a failed answer that arrives after reset", async () => {
            let resolve: (value: unknown) => void = () => undefined;
            restoreMenuNodes.mockImplementationOnce(
                () =>
                    new Promise(done => {
                        resolve = done;
                    })
            );
            const pending = presenter.restore(["t1"]);
            presenter.reset();
            resolve(Result.fail(new NavigationMenuStaleError({ cause: "editor" })));
            await pending;
            expect(host.showWriteError).not.toHaveBeenCalled();
            expect(host.refresh).not.toHaveBeenCalled();
        });

        it("toasts the message of a validation error", async () => {
            const error = new NavigationMenuValidationError("Not a deleted node.");
            restoreMenuNodes.mockResolvedValueOnce(Result.fail(error));
            await presenter.restore(["t1"]);
            expect(host.error).toHaveBeenCalledWith(error.message);
            expect(host.showWriteError).not.toHaveBeenCalled();
            expect(host.copyChanged).not.toHaveBeenCalled();
        });

        it("runs one restore at a time", async () => {
            let resolve: (value: unknown) => void = () => undefined;
            restoreMenuNodes.mockImplementationOnce(
                () =>
                    new Promise(done => {
                        resolve = done;
                    })
            );
            const first = presenter.restore(["t1"]);
            expect(presenter.vm.restoring).toBe(true);
            expect(presenter.isRestoring()).toBe(true);
            await presenter.restore(["t2"]);
            expect(restoreMenuNodes).toHaveBeenCalledTimes(1);
            resolve(Result.ok({ menu: {}, token: TOKEN, warnings: [], syncModeChanged: null }));
            await first;
            expect(presenter.vm.restoring).toBe(false);
            expect(presenter.isRestoring()).toBe(false);
        });

        it("drops an answer after reset", async () => {
            const pending = presenter.restore(["t1"]);
            presenter.reset();
            await pending;
            expect(host.adoptPublish).not.toHaveBeenCalled();
        });
    });
});
