import type { MenuSummaryDuplicate } from "./MenuSummary.js";
import { SHARED_REASONS } from "./sharedReasons.js";

const RETRY_OR_DELETE_FIRST = "Retry or delete this duplicate first.";

export interface MenuActionPermissions {
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
}

export interface MenuActionSubject {
    isRoot: boolean;
    duplicating: boolean;
    duplicate: MenuSummaryDuplicate | null;
    hasUnsavedChanges?: boolean;
    viewingRevision?: boolean;
}

export class MenuActionState {
    private constructor(
        readonly stoppedDuplicate: boolean,
        readonly duplicatingDisabledReason: string | null,
        readonly canDuplicate: boolean,
        readonly duplicateDisabledReason: string | null,
        readonly canDetach: boolean,
        readonly detachDisabledReason: string | null,
        readonly canDelete: boolean,
        readonly deleteDisabledReason: string | null,
        readonly canRetryDuplicate: boolean,
        readonly retryDisabledReason: string | null
    ) {}

    static from(summary: MenuActionSubject, permissions: MenuActionPermissions): MenuActionState {
        const stoppedDuplicate =
            summary.duplicating && !!summary.duplicate && !summary.duplicate.running;
        const runningDuplicate = summary.duplicating && !stoppedDuplicate;
        const duplicatingDisabledReason = runningDuplicate ? SHARED_REASONS.duplicating : null;

        // A stopped duplicate is an incomplete group: only Retry and Delete apply.
        let unavailableReason = duplicatingDisabledReason;
        if (stoppedDuplicate) {
            unavailableReason = RETRY_OR_DELETE_FIRST;
        }

        let duplicateDisabledReason: string | null = null;
        if (!permissions.canCreate) {
            duplicateDisabledReason = SHARED_REASONS.notAllowedToCreate;
        } else if (summary.viewingRevision) {
            duplicateDisabledReason = SHARED_REASONS.openLatestRevision;
        } else if (unavailableReason !== null) {
            duplicateDisabledReason = unavailableReason;
        } else if (summary.hasUnsavedChanges) {
            duplicateDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
        }

        const isCopy = !summary.isRoot;
        let detachDisabledReason: string | null = null;
        if (!isCopy) {
            detachDisabledReason = null;
        } else if (!permissions.canEdit) {
            detachDisabledReason = SHARED_REASONS.notAllowedToEdit;
        } else if (summary.viewingRevision) {
            detachDisabledReason = SHARED_REASONS.openLatestRevision;
        } else if (unavailableReason !== null) {
            detachDisabledReason = unavailableReason;
        } else if (summary.hasUnsavedChanges) {
            detachDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
        }

        let deleteDisabledReason: string | null = null;
        if (!permissions.canDelete) {
            deleteDisabledReason = SHARED_REASONS.notAllowedToDelete;
        } else if (summary.viewingRevision) {
            deleteDisabledReason = SHARED_REASONS.openLatestRevision;
        } else if (runningDuplicate) {
            deleteDisabledReason = SHARED_REASONS.duplicating;
        } else if (summary.hasUnsavedChanges) {
            deleteDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
        }

        let retryDisabledReason: string | null = null;
        if (stoppedDuplicate && !permissions.canCreate) {
            retryDisabledReason = SHARED_REASONS.notAllowedToCreate;
        }

        const canDuplicate = duplicateDisabledReason === null;
        const canDetach = isCopy && detachDisabledReason === null;
        const canDelete = deleteDisabledReason === null;
        const canRetryDuplicate = stoppedDuplicate && retryDisabledReason === null;
        return new MenuActionState(
            stoppedDuplicate,
            duplicatingDisabledReason,
            canDuplicate,
            duplicateDisabledReason,
            canDetach,
            detachDisabledReason,
            canDelete,
            deleteDisabledReason,
            canRetryDuplicate,
            retryDisabledReason
        );
    }
}
