import type { MenuBuildStatus } from "./MenuBuildStatus.js";
import type { MenuCopyItem } from "./MenuCopyItem.js";
import type { MenuDetails } from "./MenuDetails.js";

/** What the editor reads to open a menu: the menu, its language copies and its build status. */
export interface MenuEditorLoad {
    menu: MenuDetails;
    copies: MenuCopyItem[];
    buildStatus: MenuBuildStatus;
}
