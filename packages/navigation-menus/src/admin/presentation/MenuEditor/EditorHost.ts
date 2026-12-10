import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import type { MenuEditorVm } from "./abstractions.js";
import type { CopyEditorPresenter } from "./CopyEditor/abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { ListPreviewPresenter } from "./ListPreview/abstractions.js";
import type { NotBuiltMember } from "../NotBuiltReason.js";
import type { MenuIssues } from "./mapValidationIssues.js";
import type { MenuDraft } from "./MenuDraft.js";
import type { MenuSettingsPresenter } from "./MenuSettings/abstractions.js";

/** What sub-presenters may read and call (Decision 22). */
export interface EditorHost {
    readonly vm: MenuEditorVm;
    /** Set by the view through `setNotifier`; null before. */
    readonly notifier: EditorNotifier | null;
    /** The editor's generated rows; the list preview reads and feeds this instance (check N2). */
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly listPreview: ListPreviewPresenter.Interface;
    /** The menu settings drawer and the settings context the node form reads (Decision 9). */
    readonly menuSettings: MenuSettingsPresenter.Interface;
    /** The copy review the node form reads (7f Decision 11); inactive outside a copy's latest revision. */
    readonly copyEditor: CopyEditorPresenter.Interface;
    /** The menu's working title and settings; read it here, change it through the setters below. */
    readonly draft: MenuDraft;
    /** The menu's own validation issues (`vm.menuIssues`). */
    readonly menuIssues: MenuIssues;
    /** The last adopted save's warnings; one goes when its key changes (Decision 17). */
    readonly saveWarnings: SettingsWarning[];
    /** Refused in read-only; clears the title issue. */
    setTitle(title: string): void;
    /** Refused in read-only; clears the key's issue and drops its menu save warning. */
    setMenuSetting(key: string, value: unknown): void;
    /** Refused in read-only; clears the key's issue and drops its menu save warning. */
    removeMenuSetting(key: string): void;
    /** Drops the node save warnings of the node's override key (Decision 17). */
    overrideChanged(nodeId: string, overrideKey: string): void;
    /** The language name when known, else the code; "Any language" without one. */
    languageLabel(language: string | null): string;
    /** Clears the node's validation issues; the sync flags stay (the server owns them). */
    updateNode(id: string, patch: EditorNodePatch): void;
    /** Null when applied or waiting for the change type dialog; else why it is refused (Decision 23). */
    changeNodeType(id: string, type: string): string | null;
    /** The node's `data` and `expandPlacement` equal the loaded tree's; false for a new node. */
    isNodeDataUnchanged(nodeId: string): boolean;
    /** The latest build's issues of the node (`build.vm.nodeIssues`); empty without any. */
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
    /**
     * What the "Not built" reason reads of a menu of the open group, from raw fields only (never
     * `vm`: the build status view model reads it); null for a menu outside the group.
     */
    notBuiltMember(menuId: string): NotBuiltMember | null;
    /** Adopts the group of an identifier change; the draft, the token and the dirty state stay. */
    identifierChanged(group: MenuGroupData): void;
    /** The API answered `SlugLocked`: `vm.slugLocked` turns true. */
    identifierLocked(): void;
    /** Opens the "Duplicate as new menu" dialog for the open menu; refused while dirty. */
    openDuplicate(): void;
}
