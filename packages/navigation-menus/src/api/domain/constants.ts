export const NAVIGATION_MENU_MODEL_ID = "navMenu";
export const NAVIGATION_MENU_GROUP_MODEL_ID = "navMenuGroup";
export const NAVIGATION_MENU_SETTINGS_MODEL_ID = "navMenuSettings";
export const NAVIGATION_SETTINGS_MODEL_ID = "navSettings";
/** Error code of the storage layer for an entry that does not exist. */
export const ENTRY_NOT_FOUND_CODE = "Cms/Entry/NotFound";
/** Menus `listMenuSummaries` returns at most; more sets `truncated`. */
export const MAX_MENU_SUMMARIES = 1000;
export {
    MAX_NODE_DEPTH,
    MAX_LIST_NODES,
    MAX_TOTAL_NODES,
    NODE_ID_PATTERN
} from "~/shared/menuTree.js";
export const NAVIGATION_MENU_BUILD_MODEL_ID = "navMenuBuild";
export const NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID = "navMenuGroupRequest";
export const NAVIGATION_MENU_GROUP_OWNER_MODEL_ID = "navMenuGroupOwner";
export const NAVIGATION_MENU_SYNC_STATE_MODEL_ID = "navMenuSyncState";
export const NAVIGATION_MENU_WATCH_MODEL_ID = "navMenuWatch";
/** System writes a sync state keeps at most, the newest by `savedOn`. */
export const MAX_SYSTEM_WRITES = 50;
/** Reserved group key for "rebuild all". Generated group ids never equal it. */
export const REBUILD_ALL_GROUP_KEY = "all-menus";
/** A group owner whose heartbeat is older than this is considered gone. */
export const OWNER_STALE_AFTER_MS = 5 * 60 * 1000;
export const NAVIGATION_MENUS_BUILD_TASK = "navigationMenusBuildGroup";
export const NAVIGATION_MENUS_REBUILD_ALL_TASK = "navigationMenusRebuildAll";
/** A touched menu older than this is dropped from the group request when it is next updated. */
export const TOUCHED_MENU_TTL_MS = 60 * 60 * 1000;
/** Attempts to store a trigger's request menus (touched, deleted, sync maps) when racing writes drop them. */
export const REQUEST_PATCH_ATTEMPTS = 3;
export const NAVIGATION_MENUS_DUPLICATE_GROUP_TASK = "navigationMenusDuplicateGroup";
/** Builds `getCodeChanges` scans at most; more sets `truncated`. */
export const MAX_CODE_CHANGE_SCAN = 500;
