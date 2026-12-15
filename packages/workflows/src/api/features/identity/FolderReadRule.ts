import type { CandidateFolderReadRules } from "./CandidateFolderReadRules/index.js";

/**
 * Folder content read of the current identity, decided from folder permissions loaded once for
 * many checks (Q79), instead of one `getFolderLevelPermissions` read per check. Used by the
 * access checks (`CmsEntryAccess`, `WbPageAccess`) for bulk and candidate checks.
 */
export interface FolderReadRule {
    /** Whether the current identity can read content in the folder (never the root folder). */
    canReadFolder(folderId: string): Promise<boolean>;
    /*
     * Whether the folder's stored permissions hold a `no-access` for this user or for one of the
     * user's teams, which a team's own read would not carry over to the user. `false` when there
     * are no stored permissions to read (the access checks skip the folder rule then).
     */
    deniesIndividually(user: CandidateFolderReadRules.User): Promise<boolean>;
}
