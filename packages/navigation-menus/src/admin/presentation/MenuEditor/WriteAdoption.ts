import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

/** Whether a write's result replaces the loaded tree. */
export class WriteAdoption {
    /**
     * Whether a write result touched the latest revision, so its tree becomes the loaded tree.
     * A save always does; a rollback or an unpublish of an older revision does not.
     */
    public static adoptsMenu(result: MenuWriteResult): boolean {
        return result.menu.id === result.token.latestRevisionId;
    }
}
