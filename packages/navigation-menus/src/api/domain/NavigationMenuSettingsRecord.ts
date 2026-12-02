export type NavigationMenuSyncMode = "manual" | "draft" | "publish" | "publishWhenTranslated";

export interface NavigationMenuSettingsRecord {
    menuId: string;
    groupId: string;
    source?: string;
    syncMode?: NavigationMenuSyncMode;
    editorWatchIds: string[];
    clonedSourceHash?: string;
    adoptRequestedAt?: string;
}

export interface NavigationMenuSettingsValues {
    menuId: string;
    groupId: string;
    source?: string | null;
    syncMode?: string | null;
    editorWatchIds?: string[] | null;
    clonedSourceHash?: string | null;
    adoptRequestedAt?: string | null;
}

export interface NavigationMenuSettingsStorageInput {
    menuId?: string;
    groupId?: string;
    source?: string | null;
    syncMode?: NavigationMenuSyncMode | null;
    editorWatchIds?: string[];
    clonedSourceHash?: string | null;
    adoptRequestedAt?: string | null;
}
