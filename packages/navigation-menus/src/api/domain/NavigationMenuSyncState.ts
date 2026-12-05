export interface NavigationMenuSyncState {
    menuId: string;
    systemWatchIds: string[];
    lastSyncedSourceHash?: string;
    pendingStamp?: string;
    nextStamp?: string;
    adoptHandledAt?: string;
    /** The `savedOn` of the last revision the system wrote. */
    systemSavedOn?: string;
}

/** undefined = not updated, null = clear. */
export interface NavigationMenuSyncStatePatch {
    systemWatchIds?: string[];
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
}

export interface NavigationMenuSyncStateValues {
    menuId: string;
    systemWatchIds?: string[] | null;
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
}

/** The already merged form the transformer writes; undefined = skip, null = clear. */
export interface NavigationMenuSyncStateStorageInput {
    menuId: string;
    systemWatchIds?: string[];
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
}
