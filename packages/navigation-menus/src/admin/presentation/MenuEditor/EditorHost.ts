import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { CopyEditorPresenter } from "./CopyEditor/abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { ListPreviewPresenter } from "./ListPreview/abstractions.js";
import type { NotBuiltMembers } from "./NotBuiltMembers.js";
import type { MenuIssues } from "./ValidationIssues.js";
import type { MenuDraft } from "./MenuDraft.js";
import type { MenuSettingsPresenter } from "./MenuSettings/abstractions.js";

export interface EditorHost {
    readonly vm: MenuEditorVm;
    /** Set by the view through `setNotifier`; null before. */
    readonly notifier: EditorNotifier | null;
    /** The editor's generated rows; the list preview reads and feeds this instance. */
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly listPreview: ListPreviewPresenter.Interface;
    readonly menuSettings: MenuSettingsPresenter.Interface;
    /** The copy review the node form reads; inactive outside a copy's latest revision. */
    readonly copyEditor: CopyEditorPresenter.Interface;
    /** The menu's working title and settings; read it here, change it through the setters below. */
    readonly draft: MenuDraft;
    /** The menu's own validation issues (`vm.menuIssues`). */
    readonly menuIssues: MenuIssues;
    readonly saveWarnings: SettingsWarning[];
    /** The data keys the selected node's form keeps as not ready to save; they block Save. */
    readonly unfinishedKeys: string[];
    /** Refused in read-only; clears the title issue. */
    setTitle(title: string): void;
    /** Refused in read-only; clears the key's issue and drops its menu save warning. */
    setMenuSetting(key: string, value: unknown): void;
    /** Refused in read-only; clears the key's issue and drops its menu save warning. */
    removeMenuSetting(key: string): void;
    overrideChanged(nodeId: string, overrideKey: string): void;
    /** The language name when known, else the code; "Any language" without one. */
    languageLabel(language: string | null): string;
    /** The node's title, else its target's title, else its type's label. */
    nodeLabel(node: EditorNode): string;
    /** Clears the node's validation issues; the sync flags stay (the server owns them). */
    updateNode(id: string, patch: EditorNodePatch): void;
    /** Null when applied or waiting for the change type dialog; else why it is refused. */
    changeNodeType(id: string, type: string): string | null;
    /** The node's `data` and `expandPlacement` equal the loaded tree's; false for a new node. */
    isNodeDataUnchanged(nodeId: string): boolean;
    /** The latest build's issues of the node (`build.vm.nodeIssues`); empty without any. */
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
    /** What the "Not built" reasons read of the group's menus (raw fields only). */
    readonly notBuiltMembers: NotBuiltMembers;
    /** Adopts the group of an identifier change; the draft, the token and the dirty state stay. */
    identifierChanged(group: MenuGroupData): void;
    /** The API answered `SlugLocked`: `vm.slugLocked` turns true. */
    identifierLocked(): void;
    /** Opens the "Duplicate as new menu" dialog for the open menu; refused while dirty. */
    openDuplicate(): void;
}
