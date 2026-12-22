import type { NavigationMenu } from "./NavigationMenu.js";
import type { MenuEditToken } from "./MenuEditToken.js";

type MenuEditTokenSource = Pick<NavigationMenu, "id" | "savedOn" | "systemStamp">;

/** Builds the edit token of a menu from its latest revision. */
export class MenuEditTokenFactory {
    static create(latest: MenuEditTokenSource, publishedRevisionId: string | null): MenuEditToken {
        return {
            systemStamp: latest.systemStamp,
            savedOn: latest.savedOn,
            latestRevisionId: latest.id,
            publishedRevisionId
        };
    }
}
