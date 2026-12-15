import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyRoot } from "~/admin/domain/MenuCopyItem.js";
import { NotBuiltReason } from "~/admin/domain/NotBuiltReason.js";
import type { NotBuiltMember } from "~/admin/domain/NotBuiltReason.js";
import type { NotBuiltMembersHost } from "./NotBuiltMembersHost.js";

/** What the "Not built" reason reads of each menu of the open group, from the editor's raw fields. */
export class NotBuiltMembers {
    constructor(private readonly host: NotBuiltMembersHost) {}

    /** Null for a menu outside the group. */
    member(menuId: string): NotBuiltMember | null {
        const { group, record } = this.host;
        if (!group) {
            return null;
        }
        const item = this.host.copies.find(copy => copy.menuId === menuId) ?? null;
        const root = this.host.copyRoot?.menuId === menuId ? this.host.copyRoot : null;
        const latest = item ?? root;
        const duplicating = group.duplicating;
        const flagged = NotBuiltReason.flagged(item?.flags);
        if (record?.menuId === menuId) {
            const hasPublished = (this.host.token?.publishedRevisionId ?? null) !== null;
            const status = this.ownStatus(latest);
            const isCopy = record.source !== null;
            return {
                hasPublished,
                status,
                isCopy,
                syncMode: record.syncMode,
                flagged,
                duplicating
            };
        }
        if (!latest) {
            return null;
        }
        const syncMode = item?.syncMode ?? null;
        return {
            hasPublished: latest.status === "published",
            status: latest.status,
            isCopy: item !== null,
            syncMode,
            flagged,
            duplicating
        };
    }

    /** A revision view shows an older revision: its status is not the menu's, the latest one's is. */
    private ownStatus(latest: MenuCopyItem | MenuCopyRoot | null): string {
        const shown = this.host.menu?.status ?? "";
        if (this.host.viewingRevision === null) {
            return shown;
        }
        return latest?.status ?? shown;
    }
}
