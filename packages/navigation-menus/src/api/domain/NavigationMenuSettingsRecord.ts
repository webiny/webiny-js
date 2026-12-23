export const SYNC_MODES = ["manual", "draft", "publish", "publishWhenTranslated"] as const;

export type NavigationMenuSyncMode = (typeof SYNC_MODES)[number];

export interface NavigationMenuSettingsRecord {
    menuId: string;
    groupId: string;
    source?: string;
    syncMode?: NavigationMenuSyncMode;
    clonedSourceHash?: string;
    adoptRequestedAt?: string;
}

export interface NavigationMenuSettingsValues {
    menuId: string;
    groupId: string;
    source?: string | null;
    syncMode?: string | null;
    clonedSourceHash?: string | null;
    adoptRequestedAt?: string | null;
}

export interface NavigationMenuSettingsStorageInput {
    menuId?: string;
    groupId?: string;
    source?: string | null;
    syncMode?: NavigationMenuSyncMode | null;
    clonedSourceHash?: string | null;
    adoptRequestedAt?: string | null;
}
