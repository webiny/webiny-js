import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyRoot } from "~/admin/domain/MenuCopyItem.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { ViewedRevision } from "./abstractions.js";

/** The raw editor fields the not-built members read (never `vm`: the build status view model reads them). */
export interface NotBuiltMembersHost {
    readonly group: MenuGroupData | null;
    readonly record: MenuRecordData | null;
    readonly token: MenuEditToken | null;
    readonly menu: MenuRevisionData | null;
    readonly viewingRevision: ViewedRevision | null;
    readonly copies: MenuCopyItem[];
    readonly copyRoot: MenuCopyRoot | null;
}
