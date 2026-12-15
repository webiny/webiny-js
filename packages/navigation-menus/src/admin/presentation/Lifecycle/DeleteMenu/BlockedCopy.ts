import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";
import type { MenuActionPermissions } from "~/admin/domain/MenuActionState.js";
import type { MenuActionSubject } from "~/admin/domain/MenuActionState.js";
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
 * One copy line of the blocked delete dialog. The list builds it from a summary, the
 * editor from its copies read; a copy the host did not load has no language or detach.
 */
export class BlockedCopy {
    private constructor(private readonly copy: MenuDeleteBlockedCopy) {}

    static fromSummary(summary: MenuSummary, context: BlockedCopyContext): BlockedCopy {
        return BlockedCopy.create(summary, summary.slug, context);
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
        const menu = { menuId: item.menuId, title: item.title, ...subject };
        return BlockedCopy.create(menu, slug, context);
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
            canDetach: false,
            detachDisabledReason: null,
            canDelete: deleteDisabledReason === null,
            deleteDisabledReason
        });
    }

    private static create(
        menu: BlockedCopyMenu,
        slug: string,
        context: BlockedCopyContext
    ): BlockedCopy {
        const actions = MenuActionState.from(menu, context.permissions);
        return new BlockedCopy({
            menuId: menu.menuId,
            title: menu.title,
            slug,
            languageLabel: context.languageLabel,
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
