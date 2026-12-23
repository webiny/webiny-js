export interface NavigationMenuGroupRequest {
    groupKey: string;
    requestId: string;
    deletedMenuIds: Record<string, string>;
    touchedMenuIds: Record<string, string>;
    syncRequestedAt: Record<string, string>;
    syncSuggestedAt: Record<string, string>;
}

export interface NavigationMenuGroupRequestPatch {
    requestId?: string;
    // The maps are merged into the stored ones.
    deletedMenuIds?: Record<string, string>;
    touchedMenuIds?: Record<string, string>;
    syncRequestedAt?: Record<string, string>;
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
