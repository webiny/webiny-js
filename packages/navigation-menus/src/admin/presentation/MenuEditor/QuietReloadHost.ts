import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditorLoadInput } from "./abstractions.js";
import type { ViewedRevision } from "./abstractions.js";

/** What the quiet reload reads from and writes to the editor presenter. */
export interface QuietReloadHost {
    readonly lastLoadInput: MenuEditorLoadInput | null;
    readonly viewingRevision: ViewedRevision | null;
    /** The view went away: the read result is dropped. */
    readonly disposed: boolean;
    readonly tree: EditorNode[];
    readonly token: MenuEditToken | null;
    readonly record: MenuRecordData | null;
    readonly group: MenuGroupData | null;
    /** Clean, not saving and no dialog: a quiet reload can't drop anything the user sees. */
    canReloadQuietly(): boolean;
    /** Every expanded list node still in the tree reads its preview again, in one call. */
    reloadExpandedPreviews(): void;
    /** Takes the read menu, group, record, token and tree (a MobX action). */
    adoptQuietReload(details: MenuDetails): void;
    copyReloaded(): void;
}
