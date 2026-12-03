export interface BuildGroupTaskInput {
    groupKey: string;
    ownerToken: string;
    /** The request this pass builds. */
    requestId?: string;
    /** Menus already built in this pass. */
    doneMenuIds?: string[];
}

export interface BuildGroupTaskOutput {}
