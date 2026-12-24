export interface SystemWrite {
    revisionId: string;
    savedOn: string;
}

export interface NavigationMenuSyncState {
    menuId: string;
    lastSyncedSourceHash?: string;
    pendingStamp?: string;
    nextStamp?: string;
    adoptHandledAt?: string;
    systemSavedOn?: string;
    systemWrites: Record<string, string>;
}

// undefined = not updated, null = clear.
export interface NavigationMenuSyncStatePatch {
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
    // Merged into `systemWrites`, which keeps the newest entries only.
    systemWrite?: SystemWrite;
}

export interface NavigationMenuSyncStateValues {
    menuId: string;
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
    systemWrites?: string | null;
}

export interface NavigationMenuSyncStateStorageInput {
    menuId: string;
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
    systemWrites?: Record<string, string>;
}
