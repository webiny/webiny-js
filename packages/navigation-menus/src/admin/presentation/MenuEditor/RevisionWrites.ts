import { runInAction } from "mobx";
import type { Result } from "@webiny/feature/admin";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import type { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import type { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import type { RevisionDeleteOutcome } from "./abstractions.js";
import type { MenuWriteError } from "./MenuWriteError.js";
import type { ModeSwitchAction } from "./modeSwitchText.js";
import {
    modeSwitchText,
    switchesToDraft,
    SYNC_MODE_DRAFT_TITLE,
    syncModeDraftMessage
} from "./modeSwitchText.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import type { RevisionWritesHost } from "./RevisionWritesHost.js";

const CHANGE_MODE_TEXT = "Change mode";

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
        if (this.switchesToDraft()) {
            this.openModeSwitch("rollback", revisionId, version);
            return;
        }
        await this.writeRevision("rollback", version, () =>
            this.publishMenu.execute(revisionId, token)
        );
    }

    async unpublish(): Promise<void> {
        if (!this.canUnpublish()) {
            return;
        }
        if (this.switchesToDraft()) {
            this.openModeSwitch("unpublish", null, null);
            return;
        }
        await this.runUnpublish();
    }

    async confirmModeSwitch(): Promise<void> {
        const host = this.host;
        const dialog = host.dialog;
        if (dialog?.kind !== "modeSwitch") {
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
        if (!token || revisionId === null || host.saving || host.group?.duplicating) {
            return;
        }
        await this.writeRevision("rollback", dialog.version, () =>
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
        const wasViewed = host.viewingRevision?.id === revisionId;
        const drawerOpen = host.revisions.vm.open;
        host.setSaving(true);
        host.revisions.setError(null);
        const result = await this.deleteMenuRevision.execute(revisionId);
        // The view went away meanwhile: no reload, no navigation (one presenter per route).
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
        if (!wasViewed && wasLatest) {
            // The load reads the build status again and resets the drawer, so it opens again.
            await host.load(input);
            if (drawerOpen && !host.disposed) {
                await host.revisions.show();
            }
            return "deleted";
        }
        void host.build.refresh();
        void host.revisions.reload();
        return wasViewed ? "openLatest" : "deleted";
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
        await this.writeRevision("unpublish", null, () =>
            this.unpublishMenu.execute(menuId, token)
        );
    }

    /** A copy in a publishing sync mode switches to Draft mode on unpublish and rollback. */
    private switchesToDraft(): boolean {
        const record = this.host.record;
        return record !== null && record.source !== null && switchesToDraft(record.syncMode);
    }

    private openModeSwitch(
        action: ModeSwitchAction,
        revisionId: string | null,
        version: number | null
    ): void {
        const host = this.host;
        const text = modeSwitchText({
            action,
            languageLabel: host.languageLabel(host.menu?.language ?? null),
            sourceLanguageLabel: host.languageLabel(host.rootLanguage()),
            syncMode: host.record?.syncMode ?? "",
            version
        });
        host.setDialog({ kind: "modeSwitch", action, ...text, revisionId, version });
    }

    /**
     * An unpublish or a rollback: adopts the result as a publish (Decision 5), shows the sync mode
     * toast (Decision 12) or the write error (a stale token opens the stale dialog).
     */
    private async writeRevision(
        action: ModeSwitchAction,
        version: number | null,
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
