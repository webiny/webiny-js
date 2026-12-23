import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { CopyLine } from "~/admin/presentation/LanguageCopies/CopyLine.js";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import type { CopyEditorHost } from "~/admin/presentation/MenuEditor/CopyEditorHost.js";
import { CopyEditorPresenter as Abstraction } from "./abstractions.js";
import type { CopyEditorVm } from "./abstractions.js";
import type { FlaggedDirection } from "./abstractions.js";
import type { NodeMarksVm } from "./abstractions.js";
import { CopyControls } from "./CopyControls.js";
import { CopyTombstones } from "./CopyTombstones.js";
import { CopyTreeReview } from "./CopyTreeReview.js";
import type { CopyFilterResult } from "./CopyTreeReview.js";
import type { CopyTreeFilter } from "./CopyTreeReview.js";
import { FlaggedWalk } from "./FlaggedWalk.js";
import { OriginalTitles } from "./OriginalTitles.js";

const NO_FLAGGED_REASON = "No flagged nodes.";

const COPY_FILTERS: CopyTreeFilter[] = ["all", "flagged", "syncChanged"];
const ORIGINAL_FILTERS: CopyTreeFilter[] = ["all", "flagged"];

class CopyEditorPresenterImpl implements Abstraction.Interface {
    private host: CopyEditorHost | null = null;
    private filterMode: CopyTreeFilter = "all";
    /** The ids as clicked; `selected` is what is still checkable, in display order. */
    private selection: string[] = [];
    private originalTitles = OriginalTitles.empty();
    private writing = false;
    private syncing = false;
    private restoring = false;
    /** Each `reset` takes the next number; an answer of an older one is dropped. */
    private session = 0;
    /** Each read of the original's titles takes the next number; an older read is dropped. */
    private titlesSequence = 0;
    /** Each read of the copies takes the next number; an older read is dropped. */
    private copiesSequence = 0;
    // Counts every start and end of a sync mode change, a sync and a restore.
    private writeMarks = 0;

    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly getMenuCopies: GetMenuCopiesUseCase.Interface,
        private readonly changeMenuSyncMode: ChangeMenuSyncModeUseCase.Interface,
        private readonly syncMenuCopy: SyncMenuCopyUseCase.Interface,
        private readonly restoreMenuNodes: RestoreMenuNodesUseCase.Interface
    ) {
        makeAutoObservable<
            CopyEditorPresenterImpl,
            | "host"
            | "originalTitles"
            | "session"
            | "titlesSequence"
            | "copiesSequence"
            | "writeMarks"
            | "getMenu"
            | "getMenuCopies"
            | "changeMenuSyncMode"
            | "syncMenuCopy"
            | "restoreMenuNodes"
        >(this, {
            host: observableRef,
            originalTitles: observableRef,
            session: false,
            titlesSequence: false,
            copiesSequence: false,
            writeMarks: false,
            getMenu: false,
            getMenuCopies: false,
            changeMenuSyncMode: false,
            syncMenuCopy: false,
            restoreMenuNodes: false
        });
    }

    get vm(): CopyEditorVm {
        const host = this.host;
        if (!host || !this.reviewActive) {
            return this.inactiveVm();
        }
        if (!this.isActive) {
            return this.originalVm();
        }
        const shownFlagged = this.shownFlaggedIds;
        const selectAllCount = this.selectAllIds.length;
        const selectedNodes = this.selectedNodes;
        const syncChanged = new Set(this.review?.syncChangedIds() ?? []);
        return {
            active: true,
            reviewActive: true,
            filterItems: COPY_FILTERS,
            editable: this.editable,
            readOnlyReason: this.readOnlyReason,
            filter: this.filterMode,
            progress: this.progress(),
            flagCounts: this.review?.flagCounts() ?? [],
            modeNote: this.controls(host).modeNote(),
            nextFlaggedDisabledReason: shownFlagged.length === 0 ? NO_FLAGGED_REASON : null,
            flaggedPosition: this.walkOver(shownFlagged).position(),
            selectedIds: this.selected,
            checkableIds: this.checkableIds,
            mutedIds: this.filter()?.mutedIds ?? [],
            canMarkTranslated: this.editable && selectedNodes.some(node => node.needsTranslation),
            canMarkReviewed: this.editable && selectedNodes.some(node => syncChanged.has(node.id)),
            selectAllCount: selectAllCount > 0 ? selectAllCount : null,
            syncMode: this.controls(host).syncModeVm(),
            tombstones: this.tombstones.toVms(),
            restoreDisabledReason: this.controls(host).restoreDisabledReason(),
            restoring: this.restoring,
            originalTitles: this.originalTitles,
            sourceLanguageLabel: host.vm.sourceLanguageLabel ?? ""
        };
    }

    attach(host: CopyEditorHost): void {
        this.host = host;
    }

    start(): void {
        this.filterMode = "all";
        this.selection = [];
        this.originalTitles = OriginalTitles.empty();
        void this.readOriginal();
    }

    reset(): void {
        this.session += 1;
        this.filterMode = "all";
        this.selection = [];
        this.originalTitles = OriginalTitles.empty();
        this.writing = false;
        this.syncing = false;
        this.restoring = false;
    }

    buildEnded(): void {
        void this.readCopies();
    }

    treeReloaded(): void {
        void this.readOriginal();
    }

    isRestoring(): boolean {
        return this.restoring;
    }

    /** Reads the tree only, never `host.vm` or `vm`: the editor's `vm` calls it. */
    filter(): CopyFilterResult | null {
        const review = this.review;
        if (!review) {
            return null;
        }
        return review.filter(this.filterMode);
    }

    setFilter(mode: CopyTreeFilter): void {
        const host = this.host;
        if (!host || !this.reviewActive || !this.filterItems.includes(mode)) {
            return;
        }
        this.filterMode = mode;
        const result = this.filter();
        if (result) {
            host.reveal(result.ancestorIds);
        }
        this.advanceSelection();
    }

    selectFlagged(direction: FlaggedDirection): void {
        const host = this.host;
        if (!host || !this.reviewActive) {
            return;
        }
        const walk = this.walkOver(this.shownFlaggedIds);
        const id = direction === "next" ? walk.next() : walk.previous();
        if (id !== null) {
            host.select(id);
        }
    }

    toggleSelected(id: string): void {
        if (!this.checkableIds.includes(id)) {
            return;
        }
        const current = this.selected;
        if (current.includes(id)) {
            this.selection = current.filter(item => item !== id);
            return;
        }
        this.selection = [...current, id];
    }

    selectAllShown(): void {
        this.selection = this.selectAllIds;
    }

    clearSelection(): void {
        this.selection = [];
    }

    marksFor(id: string): NodeMarksVm {
        const node = this.host ? EditorTree.findNode(this.host.tree, id) : null;
        if (!node || !this.editable) {
            return { canMarkTranslated: false, canMarkReviewed: false };
        }
        return {
            canMarkTranslated: node.needsTranslation === true,
            canMarkReviewed: node.changedBySync === true || node.movedBySync === true
        };
    }

    markTranslated(ids: string[]): void {
        this.mark(ids, node => node.needsTranslation === true, { needsTranslation: false });
    }

    markReviewed(ids: string[]): void {
        const patch: EditorNodePatch = { changedBySync: false, movedBySync: false };
        const syncChanged = new Set(this.review?.syncChangedIds() ?? []);
        this.mark(ids, node => syncChanged.has(node.id), patch);
    }

    async setSyncMode(mode: SyncMode): Promise<void> {
        const host = this.host;
        if (!host || !this.editable) {
            return;
        }
        const line = this.copyLine(host);
        const option = line?.syncModeSelectOptions.find(item => item.value === mode);
        if (
            !line ||
            !option ||
            option.disabled ||
            line.blockedSyncModes.includes(mode) ||
            line.syncModeDisabled
        ) {
            return;
        }
        const session = this.session;
        this.writing = true;
        this.writeMarks += 1;
        const result = await this.changeMenuSyncMode.execute(host.vm.menuId, mode);
        this.writeMarks += 1;
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            this.writing = false;
        });
        if (result.isFail()) {
            host.notifier?.error(result.error.message);
            return;
        }
        const item = host.copyItem();
        if (item) {
            host.copyChanged({ ...item, syncMode: result.value.syncMode ?? mode });
        }
    }

    async syncNow(): Promise<void> {
        const host = this.host;
        if (!host || !this.editable) {
            return;
        }
        const line = this.copyLine(host);
        if (!line || line.busy || line.syncNowDisabledReason !== null) {
            return;
        }
        const session = this.session;
        host.build.markBuilding();
        this.writing = true;
        this.syncing = true;
        this.writeMarks += 1;
        const result = await this.syncMenuCopy.execute(host.vm.menuId);
        this.writeMarks += 1;
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            this.writing = false;
            this.syncing = false;
        });
        if (result.isFail()) {
            host.notifier?.error(result.error.message);
            await host.build.refresh();
            return;
        }
        const item = host.copyItem();
        if (item) {
            host.copyChanged({ ...item, syncPending: true });
        }
    }

    async restore(ids: string[]): Promise<void> {
        const host = this.host;
        const token = host?.token ?? null;
        if (!host || !token || ids.length === 0 || !this.editable || this.restoring) {
            return;
        }
        if (this.controls(host).restoreDisabledReason() !== null) {
            return;
        }
        const session = this.session;
        const text = this.tombstones.restoredText(ids);
        host.build.markBuilding();
        this.restoring = true;
        this.writeMarks += 1;
        const result = await this.restoreMenuNodes.execute({
            menuId: host.vm.menuId,
            nodeIds: ids,
            token
        });
        this.writeMarks += 1;
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            this.restoring = false;
        });
        if (result.isFail()) {
            const error = result.error;
            if (error.is("NavigationMenus/Menu/Stale")) {
                host.showWriteError(error);
            } else {
                host.notifier?.error(error.message);
            }
            void host.build.refresh();
            return;
        }
        host.adoptPublish(result.value);
        const item = host.copyItem();
        if (item) {
            host.copyChanged({ ...item, syncPending: true });
        }
        host.notifier?.success(text);
    }

    /** The copy editor: a copy's latest revision. */
    private get isActive(): boolean {
        return this.reviewActive && this.host?.vm.isCopy === true;
    }

    private get reviewActive(): boolean {
        const editor = this.host?.vm;
        return editor !== undefined && editor.viewingRevision === null;
    }

    private get filterItems(): CopyTreeFilter[] {
        return this.isActive ? COPY_FILTERS : ORIGINAL_FILTERS;
    }

    private get editable(): boolean {
        const editor = this.host?.vm;
        return this.isActive && editor !== undefined && !editor.readOnly && !editor.saving;
    }

    /** Null without a host; reads the tree only (see `filter`). */
    private get review(): CopyTreeReview | null {
        const host = this.host;
        if (!host) {
            return null;
        }
        return CopyTreeReview.from({
            tree: host.tree,
            kinds: host.kinds(),
            issuesOf: id => host.nodeBuildIssues(id),
            validationIds: host.validationIds(),
            scope: host.isCopy() ? "copy" : "original"
        });
    }

    private get readOnlyReason(): string | null {
        const code = this.host?.vm.readOnlyReason;
        if (code === "permission") {
            return SHARED_REASONS.notAllowedToEdit;
        }
        if (code === "duplicating") {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        return null;
    }

    /** The flagged nodes the search and the filter show, in display order. */
    private get shownFlaggedIds(): string[] {
        const host = this.host;
        const review = this.review;
        if (!host || !review) {
            return [];
        }
        const shown = host.shownIds();
        const flagged = review.flaggedIds();
        if (shown === null) {
            return flagged;
        }
        return flagged.filter(id => shown.has(id));
    }

    /** Empty in a read-only editor: the rows show no checkbox. */
    private get checkableIds(): string[] {
        const review = this.review;
        if (!review || !this.isActive || this.host?.vm.readOnly) {
            return [];
        }
        return review.orderedIds().filter(id => review.isCheckable(id));
    }

    private get selected(): string[] {
        const stored = new Set(this.selection);
        return this.checkableIds.filter(id => stored.has(id));
    }

    private get selectedNodes(): EditorNode[] {
        const host = this.host;
        if (!host) {
            return [];
        }
        const nodes: EditorNode[] = [];
        for (const id of this.selected) {
            const node = EditorTree.findNode(host.tree, id);
            if (node) {
                nodes.push(node);
            }
        }
        return nodes;
    }

    /** The checkable matches of the filter that the search shows as well. */
    private get selectAllIds(): string[] {
        const host = this.host;
        const result = this.filter();
        if (!host || !result || !this.isActive) {
            return [];
        }
        const shown = host.shownIds();
        const checkable = new Set(this.checkableIds);
        return result.matchIds.filter(id => checkable.has(id) && (shown === null || shown.has(id)));
    }

    private get tombstones(): CopyTombstones {
        const host = this.host;
        if (!host) {
            return CopyTombstones.from([], node => node.type);
        }
        return CopyTombstones.from(host.tombstones, node => host.nodeLabel(node));
    }

    private walkOver(candidates: string[]): FlaggedWalk {
        return FlaggedWalk.from({
            orderedIds: this.review?.orderedIds() ?? [],
            candidates,
            selectedId: this.host?.vm.selectedId ?? null
        });
    }

    private controls(host: CopyEditorHost): CopyControls {
        return CopyControls.from({
            line: this.copyLine(host),
            readOnlyReason: this.readOnlyReason,
            editable: this.editable,
            dirty: host.vm.dirty,
            sourceLanguageLabel: host.vm.sourceLanguageLabel ?? ""
        });
    }

    private originalVm(): CopyEditorVm {
        const shownFlagged = this.shownFlaggedIds;
        return {
            ...this.inactiveVm(),
            reviewActive: true,
            filterItems: ORIGINAL_FILTERS,
            flagCounts: this.review?.flagCounts() ?? [],
            nextFlaggedDisabledReason: shownFlagged.length === 0 ? NO_FLAGGED_REASON : null,
            flaggedPosition: this.walkOver(shownFlagged).position(),
            mutedIds: this.filter()?.mutedIds ?? []
        };
    }

    private inactiveVm(): CopyEditorVm {
        return {
            active: false,
            reviewActive: false,
            filterItems: [],
            editable: false,
            readOnlyReason: null,
            filter: this.filterMode,
            progress: null,
            flagCounts: [],
            modeNote: null,
            nextFlaggedDisabledReason: null,
            flaggedPosition: null,
            selectedIds: [],
            checkableIds: [],
            mutedIds: [],
            canMarkTranslated: false,
            canMarkReviewed: false,
            selectAllCount: null,
            syncMode: null,
            tombstones: [],
            restoreDisabledReason: null,
            restoring: false,
            originalTitles: this.originalTitles,
            sourceLanguageLabel: ""
        };
    }

    private progress(): CopyEditorVm["progress"] {
        const progress = this.review?.progress() ?? null;
        if (progress === null || progress.nodes === 0) {
            return null;
        }
        return progress;
    }

    private copyLine(host: CopyEditorHost): CopyLineVm | null {
        const copy = host.copyItem();
        if (!copy) {
            return null;
        }
        const editor = host.vm;
        return CopyLine.from({
            copy,
            languageLabel: host.languageLabel(copy.language),
            sourceLanguageLabel: editor.sourceLanguageLabel ?? "",
            permissions: {
                canCreate: editor.canCreate,
                canEdit: editor.canEdit,
                canDelete: editor.canDelete,
                canPublish: editor.canPublish
            },
            dirty: editor.dirty,
            saving: editor.saving,
            action: { busy: this.writing, syncing: this.syncing, error: null },
            changes: null
        }).toVm();
    }

    private mark(
        ids: string[],
        applies: (node: EditorNode) => boolean,
        patch: EditorNodePatch
    ): void {
        const host = this.host;
        if (!host || !this.editable) {
            return;
        }
        const targets: string[] = [];
        for (const id of ids) {
            const node = EditorTree.findNode(host.tree, id);
            if (node && applies(node)) {
                targets.push(id);
            }
        }
        if (targets.length === 0) {
            return;
        }
        host.patchNodes(targets, patch);
        this.advanceSelection();
    }

    /**
     * Under a filter, a selected node that is no longer shown moves the selection to the next
     * shown match after it, else clears it. The search alone keeps its own rule.
     */
    private advanceSelection(): void {
        const host = this.host;
        const result = this.filter();
        const selectedId = host?.vm.selectedId ?? null;
        if (!host || !result || selectedId === null) {
            return;
        }
        const shown = host.shownIds();
        if (shown === null || shown.has(selectedId)) {
            return;
        }
        const candidates = result.matchIds.filter(id => shown.has(id));
        host.select(this.walkOver(candidates).nextAfter());
    }

    private async readOriginal(): Promise<void> {
        const host = this.host;
        if (!host || !this.isActive) {
            return;
        }
        const rootMenuId = host.rootMenuId();
        if (rootMenuId === null) {
            return;
        }
        const session = this.session;
        this.titlesSequence += 1;
        const sequence = this.titlesSequence;
        const result = await this.getMenu.execute(rootMenuId, "published");
        if (session !== this.session || sequence !== this.titlesSequence) {
            return;
        }
        let titles = OriginalTitles.empty();
        if (!result.isFail()) {
            titles = OriginalTitles.from(result.value.menu.tree);
        }
        runInAction(() => {
            this.originalTitles = titles;
        });
    }

    private async readCopies(): Promise<void> {
        const host = this.host;
        if (!host || !this.isActive) {
            return;
        }
        const session = this.session;
        const writeMarks = this.writeMarks;
        const syncMode = host.vm.syncMode;
        this.copiesSequence += 1;
        const sequence = this.copiesSequence;
        const result = await this.getMenuCopies.execute(host.vm.menuId);
        if (session !== this.session || sequence !== this.copiesSequence) {
            return;
        }
        // The answer may predate a write that overlapped the read: read again. An unpublish or
        // the copies drawer changes the sync mode without a write mark.
        if (writeMarks !== this.writeMarks || syncMode !== host.vm.syncMode) {
            await this.readCopies();
            return;
        }
        if (result.isFail()) {
            return;
        }
        host.copiesRead(result.value);
    }
}

export const CopyEditorPresenter = Abstraction.createImplementation({
    implementation: CopyEditorPresenterImpl,
    dependencies: [
        GetMenuUseCase,
        GetMenuCopiesUseCase,
        ChangeMenuSyncModeUseCase,
        SyncMenuCopyUseCase,
        RestoreMenuNodesUseCase
    ]
});
