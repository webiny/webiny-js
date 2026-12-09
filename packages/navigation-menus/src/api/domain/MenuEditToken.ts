import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";

/** What the editor loaded for a menu; sent back on save to detect concurrent changes. */
export interface MenuEditToken {
    systemStamp: string | null;
    savedOn: string;
    latestRevisionId: string;
    publishedRevisionId: string | null;
}

/** Who saved the latest revision, and when. */
export interface MenuLastSave {
    savedBy: string | null;
    savedOn: string;
}

/** What a write mutation returns: the menu plus a token describing the state right after the write. */
export interface NavigationMenuWriteResult {
    menu: NavigationMenu;
    token: MenuEditToken;
    /** Settings warnings of an editor save (menu settings and node overrides). */
    warnings?: NavigationSettingsWarning[];
    /** Set when an editor unpublish or rollback switched a copy out of a publishing mode. */
    syncModeChanged?: NavigationMenuSyncMode;
}

export function createMenuEditToken(
    latest: NavigationMenu,
    publishedRevisionId: string | null
): MenuEditToken {
    return {
        systemStamp: latest.systemStamp,
        savedOn: latest.savedOn,
        latestRevisionId: latest.id,
        publishedRevisionId
    };
}
