export interface BuildGroupTaskInput {
    groupKey: string;
    ownerToken: string;
    requestId?: string;
    doneMenuIds?: string[];
    released?: boolean;
}

export interface BuildGroupTaskOutput {}
