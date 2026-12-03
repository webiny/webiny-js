import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";

/** What the editor loaded for a menu; sent back on save to detect concurrent changes. */
export interface MenuEditToken {
    systemStamp: string | null;
    savedOn: string;
    latestRevisionId: string;
    publishedRevisionId: string | null;
}

/** What a write mutation returns: the menu plus a token describing the state right after the write. */
export interface NavigationMenuWriteResult {
    menu: NavigationMenu;
    token: MenuEditToken;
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
