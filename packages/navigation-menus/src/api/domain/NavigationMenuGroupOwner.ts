export interface NavigationMenuBuildError {
    message: string;
    at: string;
}

export interface NavigationMenuGroupOwner {
    groupKey: string;
    ownerToken?: string;
    buildTaskId?: string;
    heartbeatAt?: string;
    everBuilt: boolean;
    slugConflict: boolean;
    handledRequestId?: string;
    stoppedRequestId?: string;
    deletionsHandledAt: Record<string, string>;
    buildErrors: Record<string, NavigationMenuBuildError>;
    syncHandledAt: Record<string, string>;
    syncErrors: Record<string, NavigationMenuBuildError>;
}

// undefined = not updated, null = clear.
export interface NavigationMenuGroupOwnerPatch {
    ownerToken?: string | null;
    buildTaskId?: string | null;
    heartbeatAt?: string | null;
    everBuilt?: boolean;
    slugConflict?: boolean;
    handledRequestId?: string | null;
    stoppedRequestId?: string | null;
    // The maps are merged into the stored ones; a null entry removes a menu's entry.
    deletionsHandledAt?: Record<string, string>;
    buildErrors?: Record<string, NavigationMenuBuildError | null>;
    syncHandledAt?: Record<string, string>;
    syncErrors?: Record<string, NavigationMenuBuildError | null>;
}

export interface NavigationMenuGroupOwnerValues {
    groupKey: string;
    ownerToken?: string | null;
    buildTaskId?: string | null;
    heartbeatAt?: string | null;
    everBuilt?: boolean | null;
    slugConflict?: boolean | null;
    handledRequestId?: string | null;
    stoppedRequestId?: string | null;
    deletionsHandledAt?: string | null;
    buildErrors?: string | null;
    syncHandledAt?: string | null;
    syncErrors?: string | null;
}

export interface NavigationMenuGroupOwnerStorageInput {
    groupKey?: string;
    ownerToken?: string | null;
    buildTaskId?: string | null;
    heartbeatAt?: string | null;
    everBuilt?: boolean;
    slugConflict?: boolean;
    handledRequestId?: string | null;
    stoppedRequestId?: string | null;
    deletionsHandledAt?: Record<string, string>;
    buildErrors?: Record<string, NavigationMenuBuildError>;
    syncHandledAt?: Record<string, string>;
    syncErrors?: Record<string, NavigationMenuBuildError>;
}
