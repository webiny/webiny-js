/** A revision the system wrote into and the `savedOn` of that write. */
export interface SystemWrite {
    revisionId: string;
    savedOn: string;
}

export interface NavigationMenuSyncState {
    menuId: string;
    systemWatchIds: string[];
    lastSyncedSourceHash?: string;
    pendingStamp?: string;
    nextStamp?: string;
    adoptHandledAt?: string;
    /** The `savedOn` of the last revision the system wrote. */
    systemSavedOn?: string;
    /** Revision id to the `savedOn` of the system's last write into it; empty when unset. */
    systemWrites: Record<string, string>;
}

/** undefined = not updated, null = clear. */
export interface NavigationMenuSyncStatePatch {
    systemWatchIds?: string[];
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
    /** Merged into `systemWrites`, which keeps the newest entries only. */
    systemWrite?: SystemWrite;
}

export interface NavigationMenuSyncStateValues {
    menuId: string;
    systemWatchIds?: string[] | null;
    lastSyncedSourceHash?: string | null;
    pendingStamp?: string | null;
    nextStamp?: string | null;
    adoptHandledAt?: string | null;
    systemSavedOn?: string | null;
    /** JSON of `systemWrites`. */
    systemWrites?: string | null;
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
    systemWrites?: Record<string, string>;
}
