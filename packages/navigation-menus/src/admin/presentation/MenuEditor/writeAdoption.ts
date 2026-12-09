import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

/**
 * Whether a write result touched the latest revision, so its tree becomes the loaded tree
 * (Decision 5). A save always does; a rollback or an unpublish of an older revision does not.
 */
export const adoptsWriteMenu = (result: MenuWriteResult): boolean =>
    result.menu.id === result.token.latestRevisionId;
