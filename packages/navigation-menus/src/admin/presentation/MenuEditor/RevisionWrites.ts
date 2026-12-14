import { runInAction } from "mobx";
import type { Result } from "@webiny/feature/admin";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import type { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import type { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import type { RevisionDeleteOutcome } from "./abstractions.js";
import type { MenuWriteError } from "./MenuWriteError.js";
import type { ModeSwitchAction } from "./modeSwitchText.js";
import { switchesToDraft } from "./modeSwitchText.js";
import { SYNC_MODE_DRAFT_TITLE } from "./modeSwitchText.js";
import { syncModeDraftMessage } from "./modeSwitchText.js";
import { RevisionWriteConfirmText } from "./RevisionWriteConfirmText.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import type { RevisionWritesHost } from "./RevisionWritesHost.js";

const CHANGE_MODE_TEXT = "Change mode";
const PUBLISHED_STATUS = "published";

/** Rollback, unpublish and revision delete of the editor (Decisions 5, 11, 12). */
export class RevisionWrites {
    constructor(
        private readonly host: RevisionWritesHost,
        private readonly publishMenu: PublishMenuUseCase.Interface,
        private readonly unpublishMenu: UnpublishMenuUseCase.Interface,
        private readonly deleteMenuRevision: DeleteMenuRevisionUseCase.Interface
    ) {}

    async publishRevision(revisionId: string, version: number): Promise<void> {
        const host = this.host;
        const token = host.token;
        if (!token) {
            return;
        }
        if (revisionId === token.latestRevisionId) {
            await host.publish();
            return;
        }
        const row = host.revisions.vm.rows.find(item => item.id === revisionId);
        if (!row || !row.publishVisible || row.publishDisabledReason !== null || host.saving) {
            return;
        }
        const switchesToDraft = this.switchesToDraft();
        const text = RevisionWriteConfirmText.rollback(version, switchesToDraft);
        host.setDialog({
            kind: "revisionWrite",
            action: "rollback",
            title: text.title,
            body: text.body,
            confirmLabel: text.confirmLabel,
            revisionId,
            version
        });
    }

    async unpublish(): Promise<void> {
        if (!this.canUnpublish()) {
            return;
        }
        const menuTitle = this.host.menu?.title ?? "";
        const switchesToDraft = this.switchesToDraft();
        const hasPublishedCopies = this.hasPublishedLanguageCopies();
        const text = RevisionWriteConfirmText.unpublish(
            menuTitle,
            switchesToDraft,
            hasPublishedCopies
        );
        this.host.setDialog({
            kind: "revisionWrite",
            action: "unpublish",
            title: text.title,
            body: text.body,
            confirmLabel: text.confirmLabel,
            revisionId: null,
            version: null
        });
    }

    async confirmRevisionWrite(): Promise<void> {
        const host = this.host;
        const dialog = host.dialog;
        if (dialog?.kind !== "revisionWrite") {
            return;
        }
        host.setDialog(null);
        if (dialog.action === "unpublish") {
            if (this.canUnpublish()) {
                await this.runUnpublish();
            }
            return;
        }
        const token = host.token;
        const revisionId = dialog.revisionId;
        const version = dialog.version;
        if (!token || revisionId === null || version === null) {
            return;
        }
        if (host.saving || host.group?.duplicating) {
            return;
        }
        const success = `Rolled back to revision ${version}.`;
        await this.writeRevision("rollback", version, success, () =>
            this.publishMenu.execute(revisionId, token)
        );
    }

    async deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome> {
        const host = this.host;
        const input = host.lastLoadInput;
        const row = host.revisions.vm.rows.find(item => item.id === revisionId);
        if (!input || !row || row.deleteDisabledReason !== null || host.saving) {
            return "failed";
        }
        const wasLatest = row.isLatest;
        const drawerOpen = host.revisions.vm.open;
        host.setSaving(true);
        host.revisions.setError(null);
        const result = await this.deleteMenuRevision.execute(revisionId);
        // The view went away meanwhile: no reload (one presenter per route).
        if (host.disposed) {
            return result.isFail() ? "failed" : "deleted";
        }
        if (result.isFail()) {
            host.setSaving(false);
            await host.revisions.reload();
            // A delete sends no token, so it is never stale (Decision 11).
            host.revisions.setError(result.error.message);
            void host.build.refresh();
            return "failed";
        }
        host.setSaving(false);
        if (wasLatest) {
            // The load reads the build status again and resets the drawer, so it opens again.
            await host.load(input);
            if (drawerOpen && !host.disposed) {
                await host.revisions.show();
            }
            return "deleted";
        }
        void host.build.refresh();
        void host.revisions.reload();
        return "deleted";
    }

    private canUnpublish(): boolean {
        const host = this.host;
        const token = host.token;
        return (
            token !== null &&
            token.publishedRevisionId !== null &&
            host.permissions.canUnpublish("menu") &&
            !host.group?.duplicating &&
            !host.saving
        );
    }

    private async runUnpublish(): Promise<void> {
        const token = this.host.token;
        const menuId = this.host.lastLoadInput?.menuId;
        if (!token || !menuId) {
            return;
        }
        const menuTitle = this.host.menu?.title ?? "";
        const success = `${menuTitle} unpublished.`;
        await this.writeRevision("unpublish", null, success, () =>
            this.unpublishMenu.execute(menuId, token)
        );
    }

    /** An original with at least one published copy: its unpublish leaves that copy published. */
    private hasPublishedLanguageCopies(): boolean {
        const record = this.host.record;
        if (record === null || record.source !== null) {
            return false;
        }
        return this.host.copies.some(copy => copy.status === PUBLISHED_STATUS);
    }

    /** A copy in a publishing sync mode switches to Draft mode on unpublish and rollback. */
    private switchesToDraft(): boolean {
        const record = this.host.record;
        return record !== null && record.source !== null && switchesToDraft(record.syncMode);
    }

    /**
     * An unpublish or a rollback: adopts the result as a publish (Decision 5), shows the sync mode
     * toast (Decision 12) next to the success toast (Decision 17), or the write error (a stale token
     * opens the stale dialog).
     */
    private async writeRevision(
        action: ModeSwitchAction,
        version: number | null,
        success: string,
        write: () => Promise<Result<MenuWriteResult, MenuWriteError>>
    ): Promise<void> {
        const host = this.host;
        // Callers may have awaited before, so outside the action (MobX strict mode).
        runInAction(() => {
            host.setSaving(true);
            host.revisions.setError(null);
        });
        const result = await write();
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                host.setSaving(false);
                host.showWriteError(error);
            });
            return;
        }
        const written = result.value;
        runInAction(() => {
            host.setSaving(false);
            host.adoptPublish(written);
            // The next unpublish or rollback of this copy must not offer the switch again.
            if (written.syncModeChanged && host.record) {
                host.setRecord({ ...host.record, syncMode: written.syncModeChanged });
            }
        });
        void host.build.refresh();
        void host.revisions.reload();
        host.notifier?.success(success);
        if (written.syncModeChanged === "draft") {
            const languageLabel = host.languageLabel(host.menu?.language ?? null);
            const message = syncModeDraftMessage(action, version, languageLabel);
            // Roadmap 7b "For 7e": the toast leads to the drawer's mode select.
            const changeMode: EditorNotifierAction = {
                text: CHANGE_MODE_TEXT,
                onClick: () => host.openLanguageCopies()
            };
            host.notifier?.infoWithAction(SYNC_MODE_DRAFT_TITLE, message, changeMode);
        }
    }
}
