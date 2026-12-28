export type RebuildAllPhase = "groups" | "sweep" | "delete";

export interface RebuildAllOrphanBuild {
    menuId: string;
    groupId: string;
    slug: string;
    language?: string;
}

export interface RebuildAllTaskInput {
    groupKey: string;
    ownerToken: string;
    requestId?: string;
    phase?: RebuildAllPhase;
    cursor?: string;
    orphanBuilds?: RebuildAllOrphanBuild[];
    released?: boolean;
    pageSize?: number;
}

export interface RebuildAllTaskOutput {}
