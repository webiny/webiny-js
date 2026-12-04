export interface NavigationMenuGroupRequest {
    groupKey: string;
    requestId: string;
    deletedMenuIds: Record<string, string>;
    touchedMenuIds: Record<string, string>;
    /** Menu id to ISO time of a sync request. */
    syncRequestedAt: Record<string, string>;
    /** Menu id to ISO time of a sync suggestion. */
    syncSuggestedAt: Record<string, string>;
}

export interface NavigationMenuGroupRequestPatch {
    requestId?: string;
    /** Merged into the stored map. */
    deletedMenuIds?: Record<string, string>;
    /** Merged into the stored map. */
    touchedMenuIds?: Record<string, string>;
    /** Merged into the stored map. */
    syncRequestedAt?: Record<string, string>;
    /** Merged into the stored map. */
    syncSuggestedAt?: Record<string, string>;
}

export interface NavigationMenuGroupRequestValues {
    groupKey: string;
    requestId?: string | null;
    deletedMenuIds?: string | null;
    touchedMenuIds?: string | null;
    syncRequestedAt?: string | null;
    syncSuggestedAt?: string | null;
}

export interface NavigationMenuGroupRequestStorageInput {
    groupKey?: string;
    requestId?: string;
    deletedMenuIds?: Record<string, string>;
    touchedMenuIds?: Record<string, string>;
    syncRequestedAt?: Record<string, string>;
    syncSuggestedAt?: Record<string, string>;
}
