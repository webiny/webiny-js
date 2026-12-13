import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import { SYNC_MODE_OPTIONS } from "~/admin/domain/syncModeOptions.js";
import { SHARED_REASONS } from "../../sharedReasons.js";
import { STATUS_TAGS } from "../../statusTag.js";
import { menuActionState } from "../../menuActionState.js";
import type { MenuActionPermissions } from "../../menuActionState.js";
import type { MenuActionSubject } from "../../menuActionState.js";
import { menuStatusState } from "../../MenuList/menuStatusState.js";
import type { MenuStatusKind } from "../../MenuList/menuStatusState.js";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";

/** What the host knows beside the copy: its language label and the user's permissions. */
export interface BlockedCopyContext {
    languageLabel: string;
    permissions: MenuActionPermissions;
}

/** The menu a copy line is built from: its id and title, and what the action rules read. */
interface BlockedCopyMenu extends MenuActionSubject {
    menuId: string;
    title: string;
}

/**
 * One copy line of the blocked delete dialog (Decision 1). The list builds it from a summary, the
 * editor from its copies read; a copy the host did not load has no language, status or detach.
 */
export class BlockedCopy {
    private constructor(private readonly copy: MenuDeleteBlockedCopy) {}

    static fromSummary(summary: MenuSummary, context: BlockedCopyContext): BlockedCopy {
        const status = menuStatusState(summary);
        return BlockedCopy.create(summary, summary.slug, status, summary.syncMode, context);
    }

    /** `groupDuplicating` comes from the group: a copy item has no duplicate state of its own. */
    static fromCopyItem(
        item: MenuCopyItem,
        groupDuplicating: boolean,
        slug: string,
        context: BlockedCopyContext
    ): BlockedCopy {
        const subject: MenuActionSubject = {
            isRoot: false,
            duplicating: groupDuplicating,
            duplicate: null
        };
        // The same rule as `menuStatusState`; a copy item carries no pending-changes flag.
        let status: MenuStatusKind = "draft";
        if (groupDuplicating) {
            status = "duplicating";
        } else if (item.status === "published") {
            status = "published";
        } else if (item.status === "unpublished") {
            status = "unpublished";
        }
        const menu = { menuId: item.menuId, title: item.title, ...subject };
        return BlockedCopy.create(menu, slug, status, item.syncMode, context);
    }

    /** A copy only the server named: its menu id is its title, and only Delete applies. */
    static unknown(menuId: string, permissions: MenuActionPermissions): BlockedCopy {
        let deleteDisabledReason: string | null = null;
        if (!permissions.canDelete) {
            deleteDisabledReason = SHARED_REASONS.notAllowedToDelete;
        }
        return new BlockedCopy({
            menuId,
            title: menuId,
            slug: "",
            languageLabel: "",
            statusLine: "",
            canDetach: false,
            detachDisabledReason: null,
            canDelete: deleteDisabledReason === null,
            deleteDisabledReason
        });
    }

    private static create(
        menu: BlockedCopyMenu,
        slug: string,
        status: MenuStatusKind,
        syncMode: string | null,
        context: BlockedCopyContext
    ): BlockedCopy {
        const actions = menuActionState(menu, context.permissions);
        const syncModeOption = SYNC_MODE_OPTIONS.find(option => option.value === syncMode);
        const parts = [STATUS_TAGS[status].text];
        if (syncModeOption) {
            parts.push(syncModeOption.label);
        }
        return new BlockedCopy({
            menuId: menu.menuId,
            title: menu.title,
            slug,
            languageLabel: context.languageLabel,
            statusLine: parts.join(" · "),
            canDetach: actions.canDetach,
            detachDisabledReason: actions.detachDisabledReason,
            canDelete: actions.canDelete,
            deleteDisabledReason: actions.deleteDisabledReason
        });
    }

    toCopy(): MenuDeleteBlockedCopy {
        return { ...this.copy };
    }
}
