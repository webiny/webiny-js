import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";
import type { MenuActionPermissions } from "~/admin/domain/MenuActionState.js";
import type { MenuActionSubject } from "~/admin/domain/MenuActionState.js";
import type { MenuDeleteBlockedCopy } from "./abstractions.js";

export interface BlockedCopyContext {
    languageLabel: string;
    permissions: MenuActionPermissions;
}

interface BlockedCopyMenu extends MenuActionSubject {
    menuId: string;
    title: string;
}

export class BlockedCopy {
    private constructor(private readonly copy: MenuDeleteBlockedCopy) {}

    static fromSummary(summary: MenuSummary, context: BlockedCopyContext): BlockedCopy {
        return BlockedCopy.create(summary, summary.slug, context);
    }

    // `groupDuplicating` comes from the group: a copy item has no duplicate state of its own.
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
