import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";

export class WriteAdoption {
    public static adoptsMenu(result: MenuWriteResult): boolean {
        return result.menu.id === result.token.latestRevisionId;
    }
}
