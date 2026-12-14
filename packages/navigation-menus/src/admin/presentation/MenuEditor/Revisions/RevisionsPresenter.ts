import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions.js";
import type { MenuEditorVm } from "../abstractions.js";
import type { EditorHost } from "../EditorHost.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import { RevisionsPresenter as Abstraction } from "./abstractions.js";
import type {
    IRevisionsPresenter,
    RevisionPublishAction,
    RevisionRow,
    RevisionsVm
} from "./abstractions.js";
import { STATUS_LIGHT } from "../../statusTag.js";
import { STATUS_TAGS } from "../../statusTag.js";
import type { StatusTag } from "../../statusTag.js";

const PUBLISH_BUILDING_REASON = "A build is running. Publish when it finishes.";
const PUBLISH_SAVING_REASON = "Wait for the save to finish.";
const UNPUBLISH_PERMISSION_REASON = "You are not allowed to unpublish menus.";
const DELETE_PERMISSION_REASON = "You are not allowed to delete menu revisions.";
const DELETE_LIVE_REASON = "The live revision can't be deleted.";
const DELETE_CURRENT_REASON = "You're editing this revision.";

class RevisionsPresenterImpl implements IRevisionsPresenter {
    private host: EditorHost | null = null;
    private open = false;
    private loading = false;
    private items: MenuRevisionItem[] = [];
    private error: string | null = null;
    /** Each `reload` and `reset` takes the next number; an older read is dropped. */
    private sequence = 0;

    constructor(private readonly listMenuRevisions: ListMenuRevisionsUseCase.Interface) {
        makeAutoObservable<
            RevisionsPresenterImpl,
            "host" | "items" | "sequence" | "listMenuRevisions"
        >(this, {
            vm: computed,
            host: false,
            items: observableRef,
            sequence: false,
            listMenuRevisions: false
        });
    }

    get vm(): RevisionsVm {
        const editor = this.host?.vm ?? null;
        return {
            open: this.open,
            loading: this.loading,
            rows: editor ? this.items.map(item => this.row(item, editor)) : [],
            error: this.error
        };
    }

    attach(host: EditorHost): void {
        this.host = host;
    }

    async show(): Promise<void> {
        this.open = true;
        this.error = null;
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
        this.loading = true;
        const result = await this.listMenuRevisions.execute(menuId);
        if (sequence !== this.sequence) {
            return;
        }
        if (result.isFail()) {
            const message = result.error.message;
            runInAction(() => {
                this.loading = false;
                this.error = message;
            });
            return;
        }
        const items = result.value;
        runInAction(() => {
            this.items = items;
            this.loading = false;
        });
    }

    setError(message: string | null): void {
        this.error = message;
    }

    reset(): void {
        this.sequence += 1;
        this.open = false;
        this.loading = false;
        this.items = [];
        this.error = null;
    }

    private row(item: MenuRevisionItem, editor: MenuEditorVm): RevisionRow {
        const isLatest = item.id === editor.latestRevisionId;
        const isPublished = item.id === editor.publishedRevisionId;
        const isCurrent = editor.viewingRevision ? item.id === editor.viewingRevision.id : isLatest;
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
            statusTag: this.statusTag(item, isPublished),
            isCurrent,
            publishAction: this.publishAction(item, isLatest, isPublished, isCurrent),
            publishDisabledReason: this.rollbackDisabledReason(editor),
            unpublishVisible: isPublished,
            unpublishDisabledReason: this.unpublishDisabledReason(editor),
            deleteDisabledReason: this.deleteDisabledReason(isPublished, isCurrent, editor)
        };
    }

    private statusTag(item: MenuRevisionItem, isPublished: boolean): StatusTag {
        if (isPublished) {
            return { text: "Live", variant: STATUS_TAGS.published.variant };
        }
        if (item.status !== "draft") {
            return { text: "Unpublished", variant: STATUS_LIGHT };
        }
        return { text: "Draft", variant: STATUS_TAGS.draft.variant };
    }

    private publishAction(
        item: MenuRevisionItem,
        isLatest: boolean,
        isPublished: boolean,
        isCurrent: boolean
    ): RevisionPublishAction | null {
        if (isPublished || isCurrent) {
            return null;
        }
        if (isLatest) {
            return "publish";
        }
        if (item.status !== "draft") {
            return "rollback";
        }
        return null;
    }

    private rollbackDisabledReason(editor: MenuEditorVm): string | null {
        if (!editor.canPublish) {
            return SHARED_REASONS.notAllowedToPublish;
        }
        if (editor.building) {
            return PUBLISH_BUILDING_REASON;
        }
        if (editor.duplicating) {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        if (editor.saving) {
            return PUBLISH_SAVING_REASON;
        }
        return null;
    }

    private unpublishDisabledReason(editor: MenuEditorVm): string | null {
        if (!editor.canUnpublish) {
            return UNPUBLISH_PERMISSION_REASON;
        }
        if (editor.duplicating) {
            return SHARED_REASONS.duplicatingReadOnly;
        }
        if (editor.saving) {
            return PUBLISH_SAVING_REASON;
        }
        return null;
    }

    private deleteDisabledReason(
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
