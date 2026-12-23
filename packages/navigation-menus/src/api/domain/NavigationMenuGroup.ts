export interface NavigationMenuGroup {
    groupId: string;
    rootMenuId: string;
    slug: string;
    /** True while a duplicate of another group is being filled. */
    duplicating: boolean;
    /** The group this one is a duplicate of. */
    duplicateOf?: string;
    duplicateTaskId?: string;
}

export interface NavigationMenuGroupCreateInput {
    groupId: string;
    rootMenuId: string;
    slug: string;
    duplicating?: boolean;
    duplicateOf?: string;
    duplicateTaskId?: string;
}

export interface NavigationMenuGroupValues {
    groupId: string;
    rootMenuId: string;
    slug: string;
    duplicating?: boolean | null;
    duplicateOf?: string | null;
    duplicateTaskId?: string | null;
}

export interface NavigationMenuGroupStorageInput {
    groupId?: string;
    rootMenuId?: string;
    slug?: string;
    duplicating?: boolean;
    duplicateOf?: string | null;
    duplicateTaskId?: string | null;
}

/** `undefined` leaves a field as it is, `null` clears `duplicateTaskId`. */
export interface NavigationMenuGroupPatch {
    slug?: string;
    duplicating?: boolean;
    duplicateTaskId?: string | null;
}
