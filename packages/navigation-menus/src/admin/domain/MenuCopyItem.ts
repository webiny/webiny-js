export interface MenuCopyFlags {
    nodes: number;
    translated: number;
    needsTranslation: number;
    missingTranslation: number;
}

export interface MenuCopySyncError {
    message: string;
    at: string;
}

export interface MenuCopyItem {
    menuId: string;
    title: string;
    language: string | null;
    status: string;
    syncMode: string;
    sourceHasChanges: boolean;
    syncPending: boolean;
    syncRecommended: boolean;
    publishPending: boolean;
    flags: MenuCopyFlags;
    syncError: MenuCopySyncError | null;
}

/** The group's root menu, the source every copy follows. */
export interface MenuCopyRoot {
    menuId: string;
    title: string;
    language: string | null;
    status: string;
}

export interface MenuCopiesData {
    rootMenuId: string;
    root: MenuCopyRoot;
    copies: MenuCopyItem[];
}
