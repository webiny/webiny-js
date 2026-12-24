import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";

export interface MenuEditToken {
    systemStamp: string | null;
    savedOn: string;
    latestRevisionId: string;
    publishedRevisionId: string | null;
}

export interface MenuLastSave {
    savedBy: string | null;
    savedOn: string;
}

export interface NavigationMenuWriteResult {
    menu: NavigationMenu;
    token: MenuEditToken;
    warnings?: NavigationSettingsWarning[];
    syncModeChanged?: NavigationMenuSyncMode;
}
