import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { ListPreviewPresenter } from "./ListPreview/abstractions.js";

/** What sub-presenters may read and call (Decision 22). */
export interface EditorHost {
    readonly vm: MenuEditorVm;
    /** Set by the view through `setNotifier`; null before. */
    readonly notifier: EditorNotifier | null;
    /** The editor's generated rows; the list preview reads and feeds this instance (check N2). */
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly listPreview: ListPreviewPresenter.Interface;
    /** Clears the node's validation issues; the sync flags stay (the server owns them). */
    updateNode(id: string, patch: EditorNodePatch): void;
    /** Null when applied or waiting for the change type dialog; else why it is refused (Decision 23). */
    changeNodeType(id: string, type: string): string | null;
    /** The node's `data` and `expandPlacement` equal the loaded tree's; false for a new node. */
    isNodeDataUnchanged(nodeId: string): boolean;
    /** The latest build's issues of the node (`build.vm.nodeIssues`); empty without any. */
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
}
