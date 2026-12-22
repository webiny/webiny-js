import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import type { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { MenuWriteError } from "./MenuWriteError.js";

export interface CopyEditorHost {
    readonly vm: MenuEditorVm;
    /** The working tree, without tombstones. */
    readonly tree: EditorNode[];
    readonly tombstones: EditorNode[];
    readonly token: MenuEditToken | null;
    readonly notifier: EditorNotifier | null;
    readonly build: BuildStatusPresenter.Interface;
    /** The group's root menu, the original every sync reads; null before the load. */
    rootMenuId(): string | null;
    /** The open menu's record has a source; read from the record, never the view model. */
    isCopy(): boolean;
    /** The open copy's entry of the editor's copies, with the record's sync mode. */
    copyItem(): MenuCopyItem | null;
    validationIds(): ReadonlySet<string>;
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
    kinds(): NodeKindResolver;
    languageLabel(language: string | null): string;
    nodeLabel(node: EditorNode): string;
    /** The ids the search and the filter show; null when neither is on. */
    shownIds(): ReadonlySet<string> | null;
    /** Selects the node and opens its ancestors; null clears the selection. */
    select(id: string | null): void;
    /** Expands the nodes. */
    reveal(ids: string[]): void;
    /** Applies the patch to every node in one tree edit; refused while editing is blocked. */
    patchNodes(ids: string[], patch: EditorNodePatch): void;
    /** The copy's record and its entry of the editor's copies follow the item. */
    copyChanged(item: MenuCopyItem): void;
    /** The copies list and the record's sync mode follow a fresh read. */
    copiesRead(data: MenuCopiesData): void;
    adoptPublish(result: MenuWriteResult): void;
    showWriteError(error: MenuWriteError): void;
}
