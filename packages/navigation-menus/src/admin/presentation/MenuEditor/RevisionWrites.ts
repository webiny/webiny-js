import { runInAction } from "mobx";
import type { Result } from "@webiny/feature/admin";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import type { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import type { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import type { RevisionDeleteOutcome } from "./abstractions.js";
import type { RevisionWriteAction } from "./abstractions.js";
import type { MenuWriteError } from "./MenuWriteError.js";
import { SyncModeDraftSwitch } from "./SyncModeDraftSwitch.js";
import { SyncModeDraftText } from "./SyncModeDraftText.js";
import { RevisionWriteConfirmText } from "./RevisionWriteConfirmText.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import type { RevisionWritesHost } from "./RevisionWritesHost.js";
import type { PendingRevisionIssues } from "./PendingRevisionIssues/abstractions.js";
import { RevisionIssuesPointer } from "./RevisionIssuesPointer.js";
import type { RevisionPublishAction } from "./Revisions/abstractions.js";

const CHANGE_MODE_TEXT = "Change mode";
const PUBLISHED_STATUS = "published";

export class RevisionWrites {
    constructor(
        private readonly host: RevisionWritesHost,
        private readonly publishMenu: PublishMenuUseCase.Interface,
        private readonly unpublishMenu: UnpublishMenuUseCase.Interface,
        private readonly deleteMenuRevision: DeleteMenuRevisionUseCase.Interface,
        private readonly pendingIssues: PendingRevisionIssues.Interface
    ) {}

    async publishRevision(revisionId: string, version: number): Promise<void> {
        const host = this.host;
        const token = host.token;
        if (!token) {
            return;
        }
        const isLatest = revisionId === token.latestRevisionId;
        if (isLatest && !host.viewingRevision) {
            await host.publish();
            return;
        }
        const row = host.revisions.vm.rows.find(item => item.id === revisionId);
        if (
            !row ||
            row.publishAction === null ||
            row.publishDisabledReason !== null ||
            host.saving
        ) {
            return;
        }
        const action = row.publishAction;
        let text: RevisionWriteConfirmText;
        if (action === "publish") {
            text = RevisionWriteConfirmText.publish(version);
        } else {
            const switchesToDraft = this.switchesToDraft();
            text = RevisionWriteConfirmText.rollback(version, switchesToDraft);
        }
        host.setDialog({
            kind: "revisionWrite",
            action,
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
        let success = `Rolled back to revision ${version}.`;
        if (dialog.action === "publish") {
            success = RevisionWriteConfirmText.published(version);
        }
        await this.writeRevision(dialog.action, revisionId, version, success, () =>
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
            // A delete sends no token, so it is never stale.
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
        await this.writeRevision("unpublish", token.publishedRevisionId, null, success, () =>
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

    /** The error toast's action keeps the issues for the revision and opens it. */
    private pointToIssues(
        action: RevisionPublishAction,
        revisionId: string,
        version: number,
        serverMessage: string,
        issues: NavigationMenuValidationIssue[]
    ): void {
        const host = this.host;
        const pointer = RevisionIssuesPointer.create(serverMessage, action, version);
        let openId: string | null = revisionId;
        if (revisionId === host.token?.latestRevisionId) {
            openId = null;
        }
        const open: EditorNotifierAction = {
            text: pointer.actionLabel,
            onClick: () => {
                this.pendingIssues.put(revisionId, issues);
                host.revisionOpener?.(openId);
            }
        };
        host.notifier?.errorWithAction(pointer.message, open);
    }

    private writesAnotherRevision(action: RevisionWriteAction, revisionId: string | null): boolean {
        const host = this.host;
        const viewing = host.viewingRevision;
        if (action === "unpublish") {
            return viewing !== null && revisionId !== viewing.id;
        }
        const openId = viewing?.id ?? host.token?.latestRevisionId ?? null;
        return revisionId !== openId;
    }

    /** A copy in a publishing sync mode switches to Draft mode on unpublish and rollback. */
    private switchesToDraft(): boolean {
        const record = this.host.record;
        return (
            record !== null &&
            record.source !== null &&
            SyncModeDraftSwitch.switchesToDraft(record.syncMode)
        );
    }

    /**
     * An unpublish, a rollback or a publish of the latest revision: adopts the result as a
     * publish, shows the sync mode toast next to the success toast, or the write error (a
     * stale token opens the stale dialog).
     */
    private async writeRevision(
        action: RevisionWriteAction,
        revisionId: string | null,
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
            const otherRevision = this.writesAnotherRevision(action, revisionId);
            runInAction(() => {
                host.setSaving(false);
                /*
                 * Node ids are shared between revisions: another revision's issues would
                 * flag and select nodes of the viewed, read-only tree.
                 */
                if (otherRevision && error.is("NavigationMenus/Menu/ValidationError")) {
                    if (action === "unpublish" || revisionId === null || version === null) {
                        host.notifier?.error(error.message);
                        return;
                    }
                    const issues = error.data?.issues;
                    const revisionIssues = Array.isArray(issues) ? issues : [];
                    this.pointToIssues(action, revisionId, version, error.message, revisionIssues);
                    return;
                }
                host.showWriteError(error);
            });
            return;
        }
        const written = result.value;
        this.pendingIssues.clear();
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
        if (written.syncModeChanged === "draft" && action !== "publish") {
            const languageLabel = host.languageLabel(host.menu?.language ?? null);
            const message = SyncModeDraftText.message(action, version, languageLabel);
            const changeMode: EditorNotifierAction = {
                text: CHANGE_MODE_TEXT,
                onClick: () => host.openLanguageCopies()
            };
            host.notifier?.infoWithAction(SyncModeDraftText.TITLE, message, changeMode);
        }
    }
}
