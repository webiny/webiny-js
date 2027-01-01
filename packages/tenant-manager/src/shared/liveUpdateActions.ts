/*
 * The actions of the websocket messages that the API sends to open pages. A message only says that
 * something changed, and holds nothing else: it reaches every page of the tenant, also of people who may
 * not see what changed. The page then reads it from the API, which checks that.
 */

/* To root's pages: a move that wasn't running, runs now. */
export const TENANT_MOVE_STARTED_ACTION = "tenantManager.tenantMove.started";

/* To root's pages: a running move is at another step or round, or ended. */
export const TENANT_MOVE_CHANGED_ACTION = "tenantManager.tenantMove.changed";

/* To root's pages: a running move got further within a step. Sent often, so a page can take its time. */
export const TENANT_MOVE_PROGRESSED_ACTION = "tenantManager.tenantMove.progressed";

/* To the pages of the tenant that is moved: its data sync has started, finished or failed. */
export const DATA_SYNC_CHANGED_ACTION = "tenantManager.dataSync.changed";
