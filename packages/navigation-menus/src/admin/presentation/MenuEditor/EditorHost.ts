import type { MenuEditorVm } from "./abstractions.js";

/** What sub-presenters may read and call (Decision 22). */
export interface EditorHost {
    readonly vm: MenuEditorVm;
}
