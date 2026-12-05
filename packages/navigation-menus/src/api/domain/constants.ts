export const NAVIGATION_MENU_MODEL_ID = "navMenu";
export const NAVIGATION_MENU_GROUP_MODEL_ID = "navMenuGroup";
export const NAVIGATION_MENU_SETTINGS_MODEL_ID = "navMenuSettings";
export const NAVIGATION_SETTINGS_MODEL_ID = "navSettings";
/** Error code of the storage layer for an entry that does not exist. */
export const ENTRY_NOT_FOUND_CODE = "Cms/Entry/NotFound";
export const MAX_NODE_DEPTH = 10;
export const MAX_LIST_NODES = 20;
/** Menus `listMenuSummaries` returns at most; more sets `truncated`. */
export const MAX_MENU_SUMMARIES = 1000;
/** Every node of a tree counts, tombstones too. */
export const MAX_TOTAL_NODES = 2000;
export const NODE_ID_PATTERN = /^[A-Za-z0-9_-]{6,40}$/;
export const SLUG_PATTERN = "^[a-z0-9]+(?:-[a-z0-9]+)*$";
export const NAVIGATION_MENU_BUILD_MODEL_ID = "navMenuBuild";
export const NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID = "navMenuGroupRequest";
export const NAVIGATION_MENU_GROUP_OWNER_MODEL_ID = "navMenuGroupOwner";
export const NAVIGATION_MENU_SYNC_STATE_MODEL_ID = "navMenuSyncState";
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
