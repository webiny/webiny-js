import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyRoot } from "~/admin/domain/MenuCopyItem.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { ViewedRevision } from "./abstractions.js";

// Never `vm`: the build status view model reads these fields.
export interface NotBuiltMembersHost {
    readonly group: MenuGroupData | null;
    readonly record: MenuRecordData | null;
    readonly token: MenuEditToken | null;
    readonly menu: MenuRevisionData | null;
    readonly viewingRevision: ViewedRevision | null;
    readonly copies: MenuCopyItem[];
    readonly copyRoot: MenuCopyRoot | null;
}
