export interface BuildGroupTaskInput {
    groupKey: string;
    ownerToken: string;
    /** The request this pass builds. */
    requestId?: string;
    /** Menus already built in this pass. */
    doneMenuIds?: string[];
    /** The owner was released; the iteration only repeats the post-release check. */
    released?: boolean;
}

export interface BuildGroupTaskOutput {}
