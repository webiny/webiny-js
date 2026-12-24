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
    changesPending: boolean;
    syncMode: string;
    sourceHasChanges: boolean;
    syncPending: boolean;
    syncRecommended: boolean;
    publishPending: boolean;
    flags: MenuCopyFlags;
    syncError: MenuCopySyncError | null;
}

export interface MenuCopyRoot {
    menuId: string;
    title: string;
    language: string | null;
    status: string;
    changesPending: boolean;
}

export interface MenuCopiesData {
    rootMenuId: string;
    root: MenuCopyRoot;
    copies: MenuCopyItem[];
}
