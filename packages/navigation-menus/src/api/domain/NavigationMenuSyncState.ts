export interface NavigationMenuSyncState {
    menuId: string;
    systemWatchIds: string[];
}

export interface NavigationMenuSyncStateValues {
    menuId: string;
    systemWatchIds?: string[] | null;
}
