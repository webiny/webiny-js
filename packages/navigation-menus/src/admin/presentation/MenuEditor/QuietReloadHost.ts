import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditorLoadInput } from "./abstractions.js";
import type { ViewedRevision } from "./abstractions.js";

export interface QuietReloadHost {
    readonly lastLoadInput: MenuEditorLoadInput | null;
    readonly viewingRevision: ViewedRevision | null;
    readonly disposed: boolean;
    readonly tree: EditorNode[];
    readonly token: MenuEditToken | null;
    readonly record: MenuRecordData | null;
    readonly group: MenuGroupData | null;
    canReloadQuietly(): boolean;
    reloadExpandedPreviews(): void;
    adoptQuietReload(details: MenuDetails): void;
    copyReloaded(): void;
}
