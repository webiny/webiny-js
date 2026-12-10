import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { SHARED_REASONS } from "../sharedReasons.js";

/** Placeholder until the designer gives the wording (design-ask). */
const RETRY_OR_DELETE_FIRST = "Retry or delete this duplicate first.";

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
    const duplicatingDisabledReason = runningDuplicate ? SHARED_REASONS.duplicating : null;

    // A stopped duplicate is an incomplete group: only Retry and Delete apply.
    let unavailableReason = duplicatingDisabledReason;
    if (stoppedDuplicate) {
        unavailableReason = RETRY_OR_DELETE_FIRST;
    }

    let duplicateDisabledReason = unavailableReason;
    if (!permissions.canCreate) {
        duplicateDisabledReason = SHARED_REASONS.notAllowedToCreate;
    }

    const isCopy = !summary.isRoot;
    let detachDisabledReason = unavailableReason;
    if (!isCopy) {
        detachDisabledReason = null;
    } else if (!permissions.canEdit) {
        detachDisabledReason = SHARED_REASONS.notAllowedToEdit;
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
        canRetryDuplicate: stoppedDuplicate && retryDisabledReason === null,
        retryDisabledReason
    };
};
