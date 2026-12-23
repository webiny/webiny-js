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
    readonly notifier: EditorNotifier | null;
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly listPreview: ListPreviewPresenter.Interface;
    readonly menuSettings: MenuSettingsPresenter.Interface;
    readonly copyEditor: CopyEditorPresenter.Interface;
    // Read it here, change it only through the setters below.
    readonly draft: MenuDraft;
    readonly menuIssues: MenuIssues;
    readonly saveWarnings: SettingsWarning[];
    readonly unfinishedKeys: string[];
    setTitle(title: string): void;
    setMenuSetting(key: string, value: unknown): void;
    removeMenuSetting(key: string): void;
    overrideChanged(nodeId: string, overrideKey: string): void;
    languageLabel(language: string | null): string;
    nodeLabel(node: EditorNode): string;
    // The sync flags stay: the server owns them.
    updateNode(id: string, patch: EditorNodePatch): void;
    changeNodeType(id: string, type: string): string | null;
    isNodeDataUnchanged(nodeId: string): boolean;
    nodeBuildIssues(nodeId: string): MenuNodeIssue[];
    readonly notBuiltMembers: NotBuiltMembers;
    identifierChanged(group: MenuGroupData): void;
    identifierLocked(): void;
    openDuplicate(): void;
}
