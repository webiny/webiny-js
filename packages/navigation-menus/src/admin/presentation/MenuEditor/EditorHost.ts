import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";

/** What sub-presenters may read and call (Decision 22). */
export interface EditorHost {
    readonly vm: MenuEditorVm;
    /** Set by the view through `setNotifier`; null before. */
    readonly notifier: EditorNotifier | null;
    /** Clears the node's validation issues; the sync flags stay (the server owns them). */
    updateNode(id: string, patch: EditorNodePatch): void;
}
