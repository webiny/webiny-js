import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodePosition } from "~/admin/domain/menuTree/EditorNode.js";
import type { UnsavedEdit } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { OverridableSetting } from "~/admin/domain/OverridableSetting.js";
import type { BuildStatusPresenter } from "./BuildStatus/abstractions.js";
import type { RevisionsPresenter } from "./Revisions/abstractions.js";
import type { GeneratedRowsPresenter } from "./GeneratedRows/abstractions.js";
import type { NodeFormPresenter } from "./NodeForm/abstractions.js";
import type { ListPreviewPresenter } from "./ListPreview/abstractions.js";
import type { MenuSettingsPresenter } from "./MenuSettings/abstractions.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";
import type { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { CopyEditorPresenter } from "./CopyEditor/abstractions.js";
import type { NodeTreePresenter } from "./NodeTree/abstractions.js";
import type { AddNodeDialogPresenter } from "./AddNodeDialog/abstractions.js";
import type { NodeFormFocusPresenter } from "./NodeFormFocus/abstractions.js";
import type { EditorHost } from "./EditorHost.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { RevisionOpener } from "./RevisionOpener.js";
import type { ModeSwitchAction } from "./SyncModeDraftText.js";
import type { MenuIssues } from "./ValidationIssues.js";
import type { NodeValidationIssues } from "./ValidationIssues.js";
import type { StaleSaveText } from "./StaleSaveText.js";

export interface MenuEditorLoadInput {
    menuId: string;
    revision: string | null;
}

export interface MenuEditorInitInput {
    notifier: EditorNotifier;
    openRevision: RevisionOpener;
    nodeTypeConfigs: NodeTypeConfig[];
    settingsFieldConfigs: SettingsFieldConfig[];
}

export interface EditorNodeType {
    type: string;
    label: string;
    group: string | null;
    expands: boolean;
    icon: React.ReactElement | null;
    description: string | null;
    config: NodeTypeConfig | null;
    overridableSettings: OverridableSetting[];
}

export type EditorStatus = "draft" | "published" | "unpublished" | "changesPending";

export interface ViewedRevision {
    id: string;
    version: number;
    status: string;
}

export interface LanguageSwitchOption {
    menuId: string;
    label: string;
    current: boolean;
}

export type EditorReadOnlyReason = "permission" | "revision" | "duplicating";

export type MoveDirection = "up" | "down" | "indent" | "outdent";

export type SiblingDirection = "previous" | "next";

export interface DeleteNodeDialogState {
    kind: "deleteNode";
    nodeId: string;
    title: string;
    descendants: number;
}

export interface MoveInCopyDialogState {
    kind: "moveInCopy";
    nodeId: string;
    to: NodePosition;
    sourceLanguageLabel: string;
}

export interface AddNodeDialogState {
    kind: "addNode";
    parentId: string | null;
    positionText: string;
}

export type StaleCause = "sync" | "editor" | "publish";

export interface StaleDialogState {
    kind: "stale";
    cause: StaleCause;
    text: StaleSaveText;
    edits: UnsavedEdit[];
}

// `publish` is a publish of the latest revision, which never switches the sync mode.
export type RevisionWriteAction = ModeSwitchAction | "publish";

export interface RevisionWriteDialogState {
    kind: "revisionWrite";
    action: RevisionWriteAction;
    title: string;
    body: string;
    confirmLabel: string;
    revisionId: string | null;
    version: number | null;
}

export interface ChangeTypeDialogState {
    kind: "changeType";
    nodeId: string;
    type: string;
    title: string;
    body: string;
}

export type EditorDialog =
    | DeleteNodeDialogState
    | MoveInCopyDialogState
    | AddNodeDialogState
    | StaleDialogState
    | RevisionWriteDialogState
    | ChangeTypeDialogState;

export type RevisionDeleteOutcome = "deleted" | "failed";

export interface MenuEditorVm {
    loading: boolean;
    loadError: string | null;
    menuId: string;
    groupId: string;
    title: string;
    identifier: string;
    slugLocked: boolean;
    language: string | null;
    languageLabel: string;
    status: EditorStatus;
    latestRevisionId: string | null;
    publishedRevisionId: string | null;
    isCopy: boolean;
    sourceLanguageLabel: string | null;
    syncMode: string | null;
    readOnly: boolean;
    readOnlyReason: EditorReadOnlyReason | null;
    readOnlyActionReason: string | null;
    viewingRevision: ViewedRevision | null;
    dirty: boolean;
    saving: boolean;
    savingText: string | null;
    building: boolean;
    duplicating: boolean;
    tree: EditorNode[];
    selectedId: string | null;
    expandedIds: string[];
    nodeTypes: EditorNodeType[];
    nodeFields: NodeFieldsData;
    languageOptions: LanguageSwitchOption[];
    search: string;
    filterIds: string[] | null;
    moveDisabledReason: string | null;
    dialog: EditorDialog | null;
    publishDisabledReason: string | null;
    nodeIssues: Record<string, NodeValidationIssues>;
    generalIssues: string[];
    menuIssues: MenuIssues;
    listNodeCount: number;
    listLimitReached: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canPublish: boolean;
    canUnpublish: boolean;
    canDelete: boolean;
    canDetach: boolean;
    detachDisabledReason: string | null;
    canDuplicate: boolean;
    duplicateDisabledReason: string | null;
    canDeleteMenu: boolean;
    deleteMenuDisabledReason: string | null;
    canReadSettings: boolean;
}

export interface IMenuEditorPresenter extends EditorHost {
    vm: MenuEditorVm;
    readonly saveAttempt: number;
    keepForm(nodeId: string, state: KeptFormState | null): void;
    isIncomplete(nodeId: string): boolean;
    hasFixErrors(nodeId: string): boolean;
    showsUnfinished(nodeId: string): boolean;
    keptState(nodeId: string): unknown;
    readonly build: BuildStatusPresenter.Interface;
    readonly revisions: RevisionsPresenter.Interface;
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly nodeForm: NodeFormPresenter.Interface;
    readonly listPreview: ListPreviewPresenter.Interface;
    readonly menuSettings: MenuSettingsPresenter.Interface;
    readonly languageCopies: LanguageCopiesPresenter.Interface;
    readonly duplicate: DuplicateMenuPresenter.Interface;
    readonly detach: DetachCopyPresenter.Interface;
    readonly delete: DeleteMenuPresenter.Interface;
    readonly copyEditor: CopyEditorPresenter.Interface;
    readonly nodeTree: NodeTreePresenter.Interface;
    readonly addNodeDialog: AddNodeDialogPresenter.Interface;
    readonly nodeFormFocus: NodeFormFocusPresenter.Interface;
    openLanguageCopies(): void;
    openDetach(menuId?: string): void;
    openDelete(onMenuDeleted: () => void): void;
    setNotifier(notifier: EditorNotifier): void;
    setRevisionOpener(open: RevisionOpener): void;
    setNodeTypeConfigs(configs: NodeTypeConfig[]): void;
    setSettingsFieldConfigs(configs: SettingsFieldConfig[]): void;
    init(input: MenuEditorInitInput): void;
    load(input: MenuEditorLoadInput): Promise<void>;
    select(nodeId: string | null): void;
    setExpandedIds(ids: string[]): void;
    refreshPreview(nodeId: string): void;
    openAddNode(parentId: string | null): void;
    addNode(type: string, parentId: string | null): void;
    deleteNode(id: string): void;
    confirmDeleteNode(): void;
    confirmTypeChange(): void;
    cancelDialog(): void;
    // False also while waiting for the move-in-copy dialog.
    moveNodeTo(id: string, to: NodePosition): boolean;
    // True also while waiting for the move-in-copy dialog.
    moveSelected(direction: MoveDirection): boolean;
    selectSibling(direction: SiblingDirection): boolean;
    setSearch(text: string): void;
    confirmMoveInCopy(dontAskAgain: boolean): void;
    addChildDisabledReason(id: string): string | null;
    save(): Promise<boolean>;
    publish(): Promise<void>;
    publishRevision(revisionId: string, version: number): Promise<void>;
    unpublish(): Promise<void>;
    confirmRevisionWrite(): Promise<void>;
    deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome>;
    reload(): Promise<void>;
    closeStaleDialog(): void;
    copyUnsavedEdits(): Promise<void>;
    dispose(): void;
}

export const MenuEditorPresenter = createAbstraction<IMenuEditorPresenter>(
    "NavigationMenus/MenuEditorPresenter"
);

export namespace MenuEditorPresenter {
    export type Interface = IMenuEditorPresenter;
    export type ViewModel = MenuEditorVm;
}
