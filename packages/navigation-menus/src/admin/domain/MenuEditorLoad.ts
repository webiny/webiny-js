import type { MenuBuildStatus } from "./MenuBuildStatus.js";
import type { MenuCopyItem } from "./MenuCopyItem.js";
import type { MenuCopyRoot } from "./MenuCopyItem.js";
import type { MenuDetails } from "./MenuDetails.js";

export interface MenuEditorLoad {
    menu: MenuDetails;
    copies: MenuCopyItem[];
    copyRoot: MenuCopyRoot;
    buildStatus: MenuBuildStatus;
}
