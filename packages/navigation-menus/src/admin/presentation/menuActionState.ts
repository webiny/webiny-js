import type { MenuSummaryDuplicate } from "~/admin/domain/MenuSummary.js";
import { SHARED_REASONS } from "./sharedReasons.js";

/** Placeholder until the designer gives the wording (design-ask). */
const RETRY_OR_DELETE_FIRST = "Retry or delete this duplicate first.";

export interface MenuActionPermissions {
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
}

/** The menu the actions are for: a list row's summary, or the editor's and the drawer's copy. */
export interface MenuActionSubject {
    isRoot: boolean;
    duplicating: boolean;
    duplicate: MenuSummaryDuplicate | null;
    /** The host has unsaved changes of this menu (the editor, the drawer in the editor). */
    hasUnsavedChanges?: boolean;
}

export interface MenuActionState {
    /** The duplicate stopped before it finished: only Retry and Delete apply. */
    stoppedDuplicate: boolean;
    /** Set while a duplicate still runs, on the original and on every copy of the group. */
    duplicatingDisabledReason: string | null;
    canDuplicate: boolean;
    duplicateDisabledReason: string | null;
    /** Copies only; an original has nothing to detach. */
    canDetach: boolean;
    detachDisabledReason: string | null;
    /** A stopped duplicate can be deleted; a running one can't. */
    canDelete: boolean;
    deleteDisabledReason: string | null;
    canRetryDuplicate: boolean;
    retryDisabledReason: string | null;
}

/** What the lifecycle actions of a menu may do (Decision 12); the list, the editor and the drawer. */
export const menuActionState = (
    summary: MenuActionSubject,
    permissions: MenuActionPermissions
): MenuActionState => {
    const stoppedDuplicate =
        summary.duplicating && !!summary.duplicate && !summary.duplicate.running;
    const runningDuplicate = summary.duplicating && !stoppedDuplicate;
    const duplicatingDisabledReason = runningDuplicate ? SHARED_REASONS.duplicating : null;

    // A stopped duplicate is an incomplete group: only Retry and Delete apply.
    let unavailableReason = duplicatingDisabledReason;
    if (stoppedDuplicate) {
        unavailableReason = RETRY_OR_DELETE_FIRST;
    }

    let duplicateDisabledReason = unavailableReason;
    if (!permissions.canCreate) {
        duplicateDisabledReason = SHARED_REASONS.notAllowedToCreate;
    } else if (duplicateDisabledReason === null && summary.hasUnsavedChanges) {
        duplicateDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
    }

    const isCopy = !summary.isRoot;
    let detachDisabledReason = unavailableReason;
    if (!isCopy) {
        detachDisabledReason = null;
    } else if (!permissions.canEdit) {
        detachDisabledReason = SHARED_REASONS.notAllowedToEdit;
    } else if (detachDisabledReason === null && summary.hasUnsavedChanges) {
        detachDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
    }

    let deleteDisabledReason: string | null = null;
    if (!permissions.canDelete) {
        deleteDisabledReason = SHARED_REASONS.notAllowedToDelete;
    } else if (runningDuplicate) {
        deleteDisabledReason = SHARED_REASONS.duplicating;
    } else if (summary.hasUnsavedChanges) {
        deleteDisabledReason = SHARED_REASONS.saveOrDiscardFirst;
    }

    let retryDisabledReason: string | null = null;
    if (stoppedDuplicate && !permissions.canCreate) {
        retryDisabledReason = SHARED_REASONS.notAllowedToCreate;
    }

    return {
        stoppedDuplicate,
        duplicatingDisabledReason,
        canDuplicate: duplicateDisabledReason === null,
        duplicateDisabledReason,
        canDetach: isCopy && detachDisabledReason === null,
        detachDisabledReason,
        canDelete: deleteDisabledReason === null,
        deleteDisabledReason,
        canRetryDuplicate: stoppedDuplicate && retryDisabledReason === null,
        retryDisabledReason
    };
};
