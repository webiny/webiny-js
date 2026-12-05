import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import type { MenuEditorVm } from "./abstractions.js";

/** What sub-presenters may read and call (Decision 22). */
export interface EditorHost {
    readonly vm: MenuEditorVm;
    /** Clears the node's validation issues; the sync flags stay (the server owns them). */
    updateNode(id: string, patch: EditorNodePatch): void;
}
