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
import type { LanguageCopiesPresenter } from "../LanguageCopies/abstractions.js";
import type { DuplicateMenuPresenter } from "../Lifecycle/DuplicateMenu/abstractions.js";
import type { DetachCopyPresenter } from "../Lifecycle/DetachCopy/abstractions.js";
import type { DeleteMenuPresenter } from "../Lifecycle/DeleteMenu/abstractions.js";
import type { CopyEditorPresenter } from "./CopyEditor/abstractions.js";
import type { NodeTreePresenter } from "./NodeTree/abstractions.js";
import type { AddNodeDialogPresenter } from "./AddNodeDialog/abstractions.js";
import type { NodeFormFocusPresenter } from "./NodeFormFocus/abstractions.js";
import type { EditorHost } from "./EditorHost.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { RevisionOpener } from "./RevisionOpener.js";
import type { ModeSwitchAction } from "./SyncModeDraftText.js";
import type { MenuIssues } from "./mapValidationIssues.js";
import type { NodeValidationIssues } from "./mapValidationIssues.js";
import type { StaleSaveText } from "./staleSaveText.js";

/** The editor route params. */
export interface MenuEditorLoadInput {
    menuId: string;
    revision: string | null;
}

/** What the view supplies the editor: its toasts, the revision route and the registered configs. */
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
    /** The settings a node of the type may override (the server's `overridableSettings`). */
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
    title: string;
    sourceLanguageLabel: string;
}

export interface AddNodeDialogState {
    kind: "addNode";
    parentId: string | null;
    positionText: string;
}

/** `error.data.cause` of `NavigationMenus/Menu/Stale`. */
export type StaleCause = "sync" | "editor" | "publish";

/** A save or publish the server refused as stale; closes only through `reload`. */
export interface StaleDialogState {
    kind: "stale";
    cause: StaleCause;
    text: StaleSaveText;
    edits: UnsavedEdit[];
}

/** A publish of the latest revision from an older one never switches the sync mode. */
export type RevisionWriteAction = ModeSwitchAction | "publish";

/**
 * Confirms an unpublish, a rollback or a publish of the latest revision while an older one
 * is open; on a copy that switches to Draft mode the body says so.
 */
export interface RevisionWriteDialogState {
    kind: "revisionWrite";
    action: RevisionWriteAction;
    title: string;
    body: string;
    confirmLabel: string;
    /** The revision to roll back to or publish; null for an unpublish. */
    revisionId: string | null;
    version: number | null;
}

/** Confirms a type change that clears the node's settings or moves its children up. */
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
    /** The menu group's id; empty before the load. */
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
    /** Why the node actions that edit the menu are off; null when the editor is not read-only. */
    readOnlyActionReason: string | null;
    viewingRevision: ViewedRevision | null;
    dirty: boolean;
    saving: boolean;
    /** The loader text over the editor while a write runs ("Saving…", "Publishing…"). */
    savingText: string | null;
    /** Mirrors `build.vm.building`, for `EditorHost` consumers. */
    building: boolean;
    /** The group is being duplicated: no edit, publish, rollback or unpublish. */
    duplicating: boolean;
    tree: EditorNode[];
    selectedId: string | null;
    expandedIds: string[];
    nodeTypes: EditorNodeType[];
    nodeFields: NodeFieldsData;
    languageOptions: LanguageSwitchOption[];
    search: string;
    /** Matches plus their ancestors; null without a search. */
    filterIds: string[] | null;
    moveDisabledReason: string | null;
    dialog: EditorDialog | null;
    /** Null when "Publish" is enabled. */
    publishDisabledReason: string | null;
    nodeIssues: Record<string, NodeValidationIssues>;
    /** The nodes a refused save found with a condition without a value; their row shows "Fix errors". */
    fixErrorIds: string[];
    /** The nodes whose data form keeps a condition without a value, in tree order. */
    incompleteIds: string[];
    /** Validation issues without a node or a menu field, shown above the tree. */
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
    /** `permissions.canRead("settings")`: the overrides alert offers "Open settings". */
    canReadSettings: boolean;
}

export interface IMenuEditorPresenter extends EditorHost {
    vm: MenuEditorVm;
    /**
     * Bumped when a rejected save or publish selects the first flagged node, with a new
     * `nodeFormFocus` request.
     */
    readonly focusErrorRequest: number;
    /** Bumped by every save, for the selected node's data form (`NodeDataFormProps.saveAttempt`). */
    readonly saveAttempt: number;
    /** A node's data form keeps its state (`NodeDataFormProps.onKeep`); refused in read-only. */
    keepForm(nodeId: string, state: KeptFormState | null): void;
    /** The node's data form keeps a condition without a value. */
    isIncomplete(nodeId: string): boolean;
    /** The node has save issues, or a refused save found its data form unfinished. */
    hasFixErrors(nodeId: string): boolean;
    /** A refused save found the node's data form unfinished (`NodeDataFormProps.showUnfinished`). */
    showsUnfinished(nodeId: string): boolean;
    /** The `state` the node's data form last kept, `null` when none (`NodeDataFormProps.kept`). */
    keptState(nodeId: string): unknown;
    /**
     * The load applied the issues kept for the opened revision; its `nodeFormFocus` request is
     * open until the node form, mounted after the load, handled it.
     */
    readonly openedWithIssues: boolean;
    /** The node form handled the focus request of an opened revision. */
    acknowledgeOpenedIssues(): void;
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
    /** The add node dialog's search; cleared when the dialog opens or closes. */
    readonly addNodeDialog: AddNodeDialogPresenter.Interface;
    /** The node form's focus on its first field in error after a rejected write. */
    readonly nodeFormFocus: NodeFormFocusPresenter.Interface;
    /** Opens the language copies drawer for the open menu. */
    openLanguageCopies(): void;
    /**
     * Opens the Detach dialog on the open copy, or on one of the original's copies (the blocked
     * delete dialog); a detach toasts, and of the open copy loads the menu again.
     */
    openDetach(menuId?: string): void;
    /**
     * Opens the delete confirm, or the blocked dialog for an original with copies;
     * `onMenuDeleted` runs once the open menu is deleted.
     */
    openDelete(onMenuDeleted: () => void): void;
    setNotifier(notifier: EditorNotifier): void;
    /** How the "Open revision <n>" action of a refused publish or rollback opens that revision. */
    setRevisionOpener(open: RevisionOpener): void;
    setNodeTypeConfigs(configs: NodeTypeConfig[]): void;
    setSettingsFieldConfigs(configs: SettingsFieldConfig[]): void;
    /**
     * The four setters above, in that order, each only for a value that differs from the one it
     * last set; never loads.
     */
    init(input: MenuEditorInitInput): void;
    load(input: MenuEditorLoadInput): Promise<void>;
    /** Opens the node's ancestors. */
    select(nodeId: string | null): void;
    /**
     * Keeps only ids of tree nodes; a newly expanded list node loads its preview, a collapsed one
     * drops it.
     */
    setExpandedIds(ids: string[]): void;
    /** Reads the list node's preview again (the tree's "Refresh"). */
    refreshPreview(nodeId: string): void;
    /** Opens the add node dialog; it closes when a node is added. */
    openAddNode(parentId: string | null): void;
    /** Adds the last child of the parent (null: the top level), selects it and opens its ancestors. */
    addNode(type: string, parentId: string | null): void;
    /** A node with children asks first through the delete dialog. */
    deleteNode(id: string): void;
    confirmDeleteNode(): void;
    /** Applies the type change of the change type dialog. */
    confirmTypeChange(): void;
    cancelDialog(): void;
    /** true = applied now; false = refused, no-op or waiting for the move-in-copy dialog. */
    moveNodeTo(id: string, to: NodePosition): boolean;
    /** true = moved, or waiting for the move-in-copy dialog; false = nothing to do or refused. */
    moveSelected(direction: MoveDirection): boolean;
    /** Over the visible rows (open state and search filter respected); true when the selection changed. */
    selectSibling(direction: SiblingDirection): boolean;
    setSearch(text: string): void;
    confirmMoveInCopy(dontAskAgain: boolean): void;
    addChildDisabledReason(id: string): string | null;
    /** true when saved or nothing to save; false when refused or failed. */
    save(): Promise<boolean>;
    /** Publishes the latest revision; saves first when dirty. */
    publish(): Promise<void>;
    /**
     * The latest revision's id is `publish()`; an older one is a rollback, confirmed
     * first through the revision write dialog.
     */
    publishRevision(revisionId: string, version: number): Promise<void>;
    unpublish(): Promise<void>;
    /** Runs the unpublish or rollback of the revision write dialog. */
    confirmRevisionWrite(): Promise<void>;
    /** After the view's confirm; never rejects, a failure goes to the revisions error. */
    deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome>;
    /** Drops the edits, loads the menu again and closes the dialog. */
    reload(): Promise<void>;
    /** Closes the stale dialog of a menu without edits; the token stays stale. */
    closeStaleDialog(): void;
    /** Puts the unsaved edits on the clipboard as text lines. */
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
