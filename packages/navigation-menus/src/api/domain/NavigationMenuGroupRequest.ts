export interface NavigationMenuGroupRequest {
    groupKey: string;
    requestId: string;
    deletedMenuIds: Record<string, string>;
    touchedMenuIds: Record<string, string>;
}

export interface NavigationMenuGroupRequestPatch {
    requestId?: string;
    /** Merged into the stored map. */
    deletedMenuIds?: Record<string, string>;
    /** Merged into the stored map. */
    touchedMenuIds?: Record<string, string>;
}

export interface NavigationMenuGroupRequestValues {
    groupKey: string;
    requestId?: string | null;
    deletedMenuIds?: string | null;
    touchedMenuIds?: string | null;
}

export interface NavigationMenuGroupRequestStorageInput {
    groupKey?: string;
    requestId?: string;
    deletedMenuIds?: Record<string, string>;
    touchedMenuIds?: Record<string, string>;
}
