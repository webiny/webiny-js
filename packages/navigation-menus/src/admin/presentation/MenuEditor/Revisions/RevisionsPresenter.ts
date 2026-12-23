import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { RevisionsPresenter as Abstraction } from "./abstractions.js";
import type { RevisionDeleteConfirm } from "./abstractions.js";
import type { RevisionRow } from "./abstractions.js";
import type { RevisionsVm } from "./abstractions.js";
import { RevisionRowStatus } from "./RevisionRowStatus.js";

const UNPUBLISH_PERMISSION_REASON = "You are not allowed to unpublish menus.";
const DELETE_PERMISSION_REASON = "You are not allowed to delete menu revisions.";
const DELETE_LIVE_REASON = "The live revision can't be deleted.";
const DELETE_CURRENT_REASON = "You're editing this revision.";

class RevisionsPresenterImpl implements Abstraction.Interface {
    private host: EditorHost | null = null;
    private open = false;
    private loading = false;
    private items: MenuRevisionItem[] = [];
    private error: string | null = null;
    private readError: string | null = null;
    private pendingDelete: RevisionRow | null = null;
    /** Each `reload` and `reset` takes the next number; an older read is dropped. */
    private sequence = 0;

    constructor(private readonly listMenuRevisions: ListMenuRevisionsUseCase.Interface) {
        makeAutoObservable<
            RevisionsPresenterImpl,
            "host" | "items" | "pendingDelete" | "sequence" | "listMenuRevisions"
        >(this, {
            vm: computed,
            host: false,
            items: observableRef,
            pendingDelete: observableRef,
            sequence: false,
            listMenuRevisions: false
        });
    }

    get vm(): RevisionsVm {
        const editor = this.host?.vm ?? null;
        return {
            open: this.open,
            loading: this.loading,
            rows: editor ? this.items.map(item => RevisionsPresenterImpl.row(item, editor)) : [],
            error: this.error ?? this.readError,
            deleteConfirm: this.deleteConfirm
        };
    }

    private get deleteConfirm(): RevisionDeleteConfirm | null {
        if (!this.pendingDelete) {
            return null;
        }
        return {
            revisionId: this.pendingDelete.id,
            title: `Delete revision ${this.pendingDelete.version}?`
        };
    }

    attach(host: EditorHost): void {
        this.host = host;
    }

    async show(): Promise<void> {
        this.open = true;
        this.error = null;
        this.readError = null;
        this.loading = true;
        await this.reload();
    }

    hide(): void {
        this.open = false;
    }

    async reload(): Promise<void> {
        const menuId = this.host?.vm.menuId;
        if (!this.open || !menuId) {
            return;
        }
        this.sequence += 1;
        const sequence = this.sequence;
        // A background read keeps the rows on screen, and the loader of a read it replaces.
        if (this.items.length === 0) {
            this.loading = true;
        }
        const result = await this.listMenuRevisions.execute(menuId);
        if (sequence !== this.sequence) {
            return;
        }
        if (result.isFail()) {
            const message = result.error.message;
            runInAction(() => {
                this.loading = false;
                this.readError = message;
            });
            return;
        }
        const items = result.value;
        runInAction(() => {
            this.items = items;
            this.loading = false;
            this.readError = null;
        });
    }

    setError(message: string | null): void {
        this.error = message;
    }

    askDelete(row: RevisionRow): void {
        this.pendingDelete = row;
    }

    closeDeleteConfirm(): void {
        this.pendingDelete = null;
    }

    reset(): void {
        this.sequence += 1;
        this.open = false;
        this.loading = false;
        this.items = [];
        this.error = null;
        this.readError = null;
        this.pendingDelete = null;
    }

    private static row(item: MenuRevisionItem, editor: MenuEditorVm): RevisionRow {
        const isLatest = item.id === editor.latestRevisionId;
        const isPublished = item.id === editor.publishedRevisionId;
        const isCurrent = editor.viewingRevision ? item.id === editor.viewingRevision.id : isLatest;
        const status = RevisionRowStatus.from(item, { isLatest, isPublished, isCurrent });
        let syncedFrom: string | null = null;
        if (item.bySync) {
            const source = editor.sourceLanguageLabel ?? "the original";
            syncedFrom = `Synced from ${source}`;
        }
        return {
            id: item.id,
            version: item.version,
            status: item.status,
            savedBy: item.savedBy?.displayName ?? null,
            bySync: item.bySync,
            syncedFrom,
            savedOn: item.savedOn,
            isLatest,
            statusTag: status.tag,
            isCurrent,
            publishAction: status.publishAction,
            publishDisabledReason: RevisionsPresenterImpl.rollbackDisabledReason(editor),
            unpublishVisible: isPublished,
            unpublishDisabledReason: RevisionsPresenterImpl.unpublishDisabledReason(editor),
            deleteDisabledReason: RevisionsPresenterImpl.deleteDisabledReason(
                isPublished,
                isCurrent,
                editor
            )
        };
    }

    private static rollbackDisabledReason(editor: MenuEditorVm): string | null {
        if (!editor.canPublish) {
            return SHARED_REASONS.notAllowedToPublish;
        }
        if (editor.building) {
            return SHARED_REASONS.publishBuilding;
        }
        if (editor.duplicating) {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        if (editor.saving) {
            return SHARED_REASONS.saving;
        }
        return null;
    }

    private static unpublishDisabledReason(editor: MenuEditorVm): string | null {
        if (!editor.canUnpublish) {
            return UNPUBLISH_PERMISSION_REASON;
        }
        if (editor.duplicating) {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        if (editor.saving) {
            return SHARED_REASONS.saving;
        }
        return null;
    }

    private static deleteDisabledReason(
        isPublished: boolean,
        isCurrent: boolean,
        editor: MenuEditorVm
    ): string | null {
        if (!editor.canDelete) {
            return DELETE_PERMISSION_REASON;
        }
        if (isPublished) {
            return DELETE_LIVE_REASON;
        }
        if (isCurrent) {
            return DELETE_CURRENT_REASON;
        }
        return null;
    }
}

export const RevisionsPresenter = Abstraction.createImplementation({
    implementation: RevisionsPresenterImpl,
    dependencies: [ListMenuRevisionsUseCase]
});
