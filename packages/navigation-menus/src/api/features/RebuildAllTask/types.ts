export type RebuildAllPhase = "groups" | "sweep" | "delete";

export interface RebuildAllOrphanBuild {
    menuId: string;
    /** The gone group; the delete phase removes the build only while it still belongs to it. */
    groupId: string;
    slug: string;
    language?: string;
}

export interface RebuildAllTaskInput {
    /** Always the reserved key `all-menus`. */
    groupKey: string;
    ownerToken: string;
    /** The request this pass handles. */
    requestId?: string;
    phase?: RebuildAllPhase;
    /** Cursor of the current phase's page list; an empty string starts at the first page. */
    cursor?: string;
    /** Builds whose group is gone, collected by the sweep and removed by the delete phase. */
    orphanBuilds?: RebuildAllOrphanBuild[];
    /** The owner was released; only the check for a request stored afterwards is left. */
    released?: boolean;
    /** Default 50. */
    pageSize?: number;
}

export interface RebuildAllTaskOutput {}
