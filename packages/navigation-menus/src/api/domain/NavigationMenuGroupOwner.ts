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
    /** The request that was current when a user stopped the build. */
    stoppedRequestId?: string;
    deletionsHandledAt: Record<string, string>;
    buildErrors: Record<string, NavigationMenuBuildError>;
    syncHandledAt: Record<string, string>;
    syncErrors: Record<string, NavigationMenuBuildError>;
}

/** undefined = not updated, null = clear. */
export interface NavigationMenuGroupOwnerPatch {
    ownerToken?: string | null;
    buildTaskId?: string | null;
    heartbeatAt?: string | null;
    everBuilt?: boolean;
    slugConflict?: boolean;
    handledRequestId?: string | null;
    stoppedRequestId?: string | null;
    /** Merged into the stored map. */
    deletionsHandledAt?: Record<string, string>;
    /** Merged into the stored map; null removes a menu's entry. */
    buildErrors?: Record<string, NavigationMenuBuildError | null>;
    /** Merged into the stored map. */
    syncHandledAt?: Record<string, string>;
    /** Merged into the stored map; null removes a menu's entry. */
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

/** The already merged form the transformer writes. */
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
