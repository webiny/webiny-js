import type { MenuSummary } from "~/admin/domain/MenuSummary.js";

/** Placeholder until the designer gives the wording (design-ask). */
const STILL_BEING_DUPLICATED = "This menu is still being duplicated.";
/** Placeholder until the designer gives the wording (design-ask). */
const RETRY_OR_DELETE_FIRST = "Retry or delete this duplicate first.";
const NOT_ALLOWED_TO_CREATE = "You are not allowed to create menus.";
const NOT_ALLOWED_TO_EDIT = "You are not allowed to edit menus.";

export interface MenuActionPermissions {
    canCreate: boolean;
    canEdit: boolean;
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
    canRetryDuplicate: boolean;
    retryDisabledReason: string | null;
}

/** What the lifecycle actions of a menu row may do (Decision 12). */
export const menuActionState = (
    summary: MenuSummary,
    permissions: MenuActionPermissions
): MenuActionState => {
    const stoppedDuplicate =
        summary.duplicating && !!summary.duplicate && !summary.duplicate.running;
    const runningDuplicate = summary.duplicating && !stoppedDuplicate;
    const duplicatingDisabledReason = runningDuplicate ? STILL_BEING_DUPLICATED : null;

    // A stopped duplicate is an incomplete group: only Retry and Delete apply.
    let unavailableReason = duplicatingDisabledReason;
    if (stoppedDuplicate) {
        unavailableReason = RETRY_OR_DELETE_FIRST;
    }

    let duplicateDisabledReason = unavailableReason;
    if (!permissions.canCreate) {
        duplicateDisabledReason = NOT_ALLOWED_TO_CREATE;
    }

    const isCopy = !summary.isRoot;
    let detachDisabledReason = unavailableReason;
    if (!isCopy) {
        detachDisabledReason = null;
    } else if (!permissions.canEdit) {
        detachDisabledReason = NOT_ALLOWED_TO_EDIT;
    }

    let retryDisabledReason: string | null = null;
    if (stoppedDuplicate && !permissions.canCreate) {
        retryDisabledReason = NOT_ALLOWED_TO_CREATE;
    }

    return {
        stoppedDuplicate,
        duplicatingDisabledReason,
        canDuplicate: duplicateDisabledReason === null,
        duplicateDisabledReason,
        canDetach: isCopy && detachDisabledReason === null,
        detachDisabledReason,
        canRetryDuplicate: stoppedDuplicate && retryDisabledReason === null,
        retryDisabledReason
    };
};
