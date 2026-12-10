import { makeAutoObservable, observableRef, runInAction } from "mobx";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import { findNode } from "~/admin/domain/menuTree/treeQueries.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions.js";
import { CopyLine, DIRTY_REASON } from "../../LanguageCopies/CopyLine.js";
import type { CopyLineVm } from "../../LanguageCopies/abstractions.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import type { CopyEditorHost } from "../CopyEditorHost.js";
import { CopyEditorPresenter as Abstraction } from "./abstractions.js";
import type {
    CopyEditorVm,
    CopySyncModeVm,
    FlaggedDirection,
    FlaggedPositionVm,
    ICopyEditorPresenter,
    TombstoneVm
} from "./abstractions.js";
import { CopyTreeReview } from "./CopyTreeReview.js";
import type { CopyFilterResult, CopyTreeFilter } from "./CopyTreeReview.js";
import { OriginalTitles } from "./OriginalTitles.js";

// Placeholders (7f Decisions 4, 13).
const NO_FLAGGED_REASON = "No flagged nodes.";
const RESTORED_ONE_SUFFIX = "is restored with the next sync.";
const RESTORED_MANY_SUFFIX = "nodes are restored with the next sync.";
const UNTITLED_NODE = "The node";

class CopyEditorPresenterImpl implements ICopyEditorPresenter {
    private host: CopyEditorHost | null = null;
    private filterMode: CopyTreeFilter = "all";
    /** The ids as clicked; `selected` is what is still checkable, in display order. */
    private selection: string[] = [];
    private originalTitles = OriginalTitles.empty();
    private syncing = false;
    private restoring = false;
    /** Each `reset` takes the next number; an answer of an older one is dropped. */
    private session = 0;
    /** Each read of the original's titles takes the next number; an older read is dropped. */
    private titlesSequence = 0;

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
            | "getMenu"
            | "getMenuCopies"
            | "changeMenuSyncMode"
            | "syncMenuCopy"
            | "restoreMenuNodes"
        >(this, {
            host: false,
            originalTitles: observableRef,
            session: false,
            titlesSequence: false,
            getMenu: false,
            getMenuCopies: false,
            changeMenuSyncMode: false,
            syncMenuCopy: false,
            restoreMenuNodes: false
        });
    }

    get vm(): CopyEditorVm {
        const host = this.host;
        if (!host || !this.isActive) {
            return this.inactiveVm();
        }
        const shownFlagged = this.shownFlaggedIds;
        const selectAllCount = this.selectAllIds.length;
        const selectedNodes = this.selectedNodes;
        const syncChanged = new Set(this.review?.syncChangedIds() ?? []);
        const selectedId = host.vm.selectedId;
        const flaggedIndex = selectedId === null ? -1 : shownFlagged.indexOf(selectedId);
        const flaggedPosition: FlaggedPositionVm = {
            index: flaggedIndex < 0 ? null : flaggedIndex + 1,
            total: shownFlagged.length
        };
        return {
            active: true,
            editable: this.editable,
            readOnlyReason: this.readOnlyReason,
            filter: this.filterMode,
            progress: this.progress(),
            flagCounts: this.review?.flagCounts() ?? [],
            publishesAtFull: host.copyItem()?.syncMode === "publishWhenTranslated",
            nextFlaggedDisabledReason: shownFlagged.length === 0 ? NO_FLAGGED_REASON : null,
            flaggedPosition,
            selectedIds: this.selected,
            checkableIds: this.checkableIds,
            mutedIds: this.filter()?.mutedIds ?? [],
            canMarkTranslated: this.editable && selectedNodes.some(node => node.needsTranslation),
            canMarkReviewed: this.editable && selectedNodes.some(node => syncChanged.has(node.id)),
            selectAllCount: selectAllCount > 0 ? selectAllCount : null,
            syncMode: this.syncModeVm(host),
            tombstones: this.tombstoneVms,
            restoreDisabledReason: this.restoreReason,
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
        this.syncing = false;
        this.restoring = false;
    }

    buildEnded(): void {
        void this.readCopies();
    }

    treeReloaded(): void {
        void this.readOriginal();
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
        if (!host || !this.isActive) {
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
        const review = this.review;
        if (!host || !review || !this.isActive) {
            return;
        }
        const flagged = this.shownFlaggedIds;
        if (flagged.length === 0) {
            return;
        }
        const positions = new Map<string, number>();
        review.orderedIds().forEach((id, index) => positions.set(id, index));
        const selectedId = host.vm.selectedId;
        const position = selectedId === null ? -1 : (positions.get(selectedId) ?? -1);
        const before = (id: string): boolean => (positions.get(id) ?? 0) < position;
        const after = (id: string): boolean => (positions.get(id) ?? 0) > position;
        if (direction === "next") {
            host.select(flagged.find(after) ?? flagged[0]);
            return;
        }
        const reversed = [...flagged].reverse();
        host.select(reversed.find(before) ?? reversed[0]);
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
        const option = line?.syncModeOptions.find(item => item.value === mode);
        if (!line || !option || option.disabled || line.syncModeDisabled) {
            return;
        }
        const session = this.session;
        this.syncing = true;
        const result = await this.changeMenuSyncMode.execute(host.vm.menuId, mode);
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            this.syncing = false;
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
        this.syncing = true;
        const result = await this.syncMenuCopy.execute(host.vm.menuId);
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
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
        if (this.restoreReason !== null) {
            return;
        }
        const session = this.session;
        const text = this.restoredText(ids);
        host.build.markBuilding();
        this.restoring = true;
        const result = await this.restoreMenuNodes.execute({
            menuId: host.vm.menuId,
            nodeIds: ids,
            token
        });
        if (session !== this.session) {
            return;
        }
        runInAction(() => {
            this.restoring = false;
        });
        if (result.isFail()) {
            await host.build.refresh();
            const error = result.error;
            if (error.is("NavigationMenus/Menu/Stale")) {
                host.showWriteError(error);
                return;
            }
            host.notifier?.error(error.message);
            return;
        }
        host.adoptPublish(result.value);
        const item = host.copyItem();
        if (item) {
            host.copyChanged({ ...item, syncPending: true });
        }
        host.notifier?.success(text);
    }

    private get isActive(): boolean {
        const editor = this.host?.vm;
        return editor !== undefined && editor.isCopy && editor.viewingRevision === null;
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
            validationIds: host.validationIds()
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
            const node = findNode(host.tree, id);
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

    private get tombstoneVms(): TombstoneVm[] {
        const host = this.host;
        if (!host) {
            return [];
        }
        return host.tombstones.map(node => {
            const titleIsTypeLabel = !node.title;
            const title = node.title ? node.title : host.typeLabel(node.type);
            return { id: node.id, title, titleIsTypeLabel };
        });
    }

    /** Null when Restore is enabled, and while saving or restoring (the view reads `editable`). */
    private get restoreReason(): string | null {
        if (!this.editable) {
            return this.readOnlyReason;
        }
        if (this.host?.vm.dirty) {
            return DIRTY_REASON;
        }
        return null;
    }

    private inactiveVm(): CopyEditorVm {
        return {
            active: false,
            editable: false,
            readOnlyReason: null,
            filter: this.filterMode,
            progress: null,
            flagCounts: [],
            publishesAtFull: false,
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
            permissions: { canEdit: editor.canEdit, canPublish: editor.canPublish },
            dirty: editor.dirty,
            action: { busy: this.syncing, error: null },
            changes: null
        }).toVm();
    }

    /** The read-only reason wins over the line's own reasons (7f Decision 2). */
    private syncModeVm(host: CopyEditorHost): CopySyncModeVm | null {
        const line = this.copyLine(host);
        if (!line) {
            return null;
        }
        const reason = this.readOnlyReason;
        return {
            value: line.syncMode,
            options: line.syncModeSelectOptions,
            disabled: line.syncModeDisabled || !this.editable,
            note: reason ?? line.syncModeNote,
            syncNowDisabledReason: reason ?? line.syncNowDisabledReason,
            busy: line.busy
        };
    }

    private restoredText(ids: string[]): string {
        if (ids.length !== 1) {
            return `${ids.length} ${RESTORED_MANY_SUFFIX}`;
        }
        const tombstone = this.tombstoneVms.find(item => item.id === ids[0]);
        const title = tombstone ? tombstone.title : UNTITLED_NODE;
        return `${title} ${RESTORED_ONE_SUFFIX}`;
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
            const node = findNode(host.tree, id);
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
        const review = this.review;
        const result = this.filter();
        const selectedId = host?.vm.selectedId ?? null;
        if (!host || !review || !result || selectedId === null) {
            return;
        }
        const shown = host.shownIds();
        if (shown === null || shown.has(selectedId)) {
            return;
        }
        const positions = new Map<string, number>();
        review.orderedIds().forEach((id, index) => positions.set(id, index));
        const position = positions.get(selectedId) ?? -1;
        const next = result.matchIds.find(id => {
            return shown.has(id) && (positions.get(id) ?? -1) > position;
        });
        host.select(next ?? null);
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
        if (result.isFail()) {
            return;
        }
        const titles = OriginalTitles.from(result.value.menu.tree);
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
        const result = await this.getMenuCopies.execute(host.vm.menuId);
        if (session !== this.session || result.isFail()) {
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
