import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import { STATUS_TAGS } from "../statusTag.js";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";
import { menuActionState } from "./menuActionState.js";
import { menuStatusState } from "./menuStatusState.js";

const NOT_ALLOWED_TO_DELETE = "You are not allowed to delete menus.";
const BEING_DUPLICATED = "This menu is being duplicated.";

export interface MenuBlockedCopyPermissions {
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
}

/**
 * One copy line of the blocked delete dialog. A copy the list did not load (`summary` undefined)
 * has no language, status or detach; the server still answers its delete.
 */
export const menuBlockedCopy = (
    menuId: string,
    summary: MenuSummary | undefined,
    languageLabel: string,
    permissions: MenuBlockedCopyPermissions
): MenuDeleteBlockedCopy => {
    let deleteDisabledReason: string | null = null;
    if (!permissions.canDelete) {
        deleteDisabledReason = NOT_ALLOWED_TO_DELETE;
    } else if (summary?.duplicating && summary.duplicate?.running !== false) {
        deleteDisabledReason = BEING_DUPLICATED;
    }
    if (!summary) {
        return {
            menuId,
            title: menuId,
            languageLabel: "",
            statusLine: "",
            canDetach: false,
            detachDisabledReason: null,
            canDelete: deleteDisabledReason === null,
            deleteDisabledReason
        };
    }

    const actions = menuActionState(summary, permissions);
    const syncMode = SYNC_MODE_OPTIONS.find(option => option.value === summary.syncMode);
    const parts = [STATUS_TAGS[menuStatusState(summary)].text];
    if (syncMode) {
        parts.push(syncMode.label);
    }

    return {
        menuId,
        title: summary.title,
        languageLabel,
        statusLine: parts.join(" · "),
        canDetach: actions.canDetach,
        detachDisabledReason: actions.detachDisabledReason,
        canDelete: deleteDisabledReason === null,
        deleteDisabledReason
    };
};
