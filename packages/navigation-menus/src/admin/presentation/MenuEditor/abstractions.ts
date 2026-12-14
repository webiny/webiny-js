import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode, NodePosition } from "~/admin/domain/menuTree/EditorNode.js";
import type { UnsavedEdit } from "~/admin/domain/menuTree/describeUnsavedEdits.js";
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
import type { EditorHost } from "./EditorHost.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { ModeSwitchAction } from "./modeSwitchText.js";
import type { MenuIssues } from "./mapValidationIssues.js";
import type { NodeValidationIssues } from "./mapValidationIssues.js";
import type { StaleSaveText } from "./staleSaveText.js";

/** The editor route params. */
export interface MenuEditorLoadInput {
    menuId: string;
    revision: string | null;
}

/** A server node type with its admin registration, when there is one (Decision 4). */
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

/** Confirms the delete of a node with children (Decision 19). */
export interface DeleteNodeDialogState {
    kind: "deleteNode";
    nodeId: string;
    title: string;
    descendants: number;
}

/** Asks before moving a synced node of a copy (Decision 10). */
export interface MoveInCopyDialogState {
    kind: "moveInCopy";
    nodeId: string;
    to: NodePosition;
    title: string;
    sourceLanguageLabel: string;
}

/** "Top level" or "Child of <path joined by ' › '>" (Decision 20). */
export interface AddNodeDialogState {
    kind: "addNode";
    parentId: string | null;
    positionText: string;
}

/** `error.data.cause` of `NavigationMenus/Menu/Stale`. */
export type StaleCause = "sync" | "editor" | "publish";

/** A save or publish the server refused as stale; closes only through `reload` (Decision 7). */
export interface StaleDialogState {
    kind: "stale";
    cause: StaleCause;
    text: StaleSaveText;
    edits: UnsavedEdit[];
}

/**
 * Confirms an unpublish or a rollback (Decision 17); on a copy that switches to Draft mode the body
 * says so (Decision 12).
 */
export interface RevisionWriteDialogState {
    kind: "revisionWrite";
    action: ModeSwitchAction;
    title: string;
    body: string;
    confirmLabel: string;
    /** The revision to roll back to; null for an unpublish. */
    revisionId: string | null;
    version: number | null;
}

/** Confirms a type change that clears the node's settings or moves its children up (C8). */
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
    /** The draft title, or the loaded title while the draft title is blank (Decision 9). */
    title: string;
    /** The menu group's identifier (its slug); the menu settings drawer changes it (7e Decision 13). */
    identifier: string;
    /** The group was built: its identifier can no longer change (7e Decision 13). */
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
    viewingRevision: ViewedRevision | null;
    dirty: boolean;
    saving: boolean;
    /** The loader text over the editor while a write runs ("Saving…", "Publishing…"). */
    savingText: string | null;
    /** Mirrors `build.vm.building`, for `EditorHost` consumers. */
    building: boolean;
    /** The group is being duplicated: no edit, publish, rollback or unpublish (Decision 17). */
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
    /** Null when "Publish" is enabled (Decision 6). */
    publishDisabledReason: string | null;
    /** Validation issues by node id; editing a node clears its entry (Decision 9). */
    nodeIssues: Record<string, NodeValidationIssues>;
    /** Validation issues without a node or a menu field, shown above the tree. */
    generalIssues: string[];
    /** The menu title's and settings' issues; their setters clear their own entry (Decision 9). */
    menuIssues: MenuIssues;
    listNodeCount: number;
    listLimitReached: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canPublish: boolean;
    canUnpublish: boolean;
    canDelete: boolean;
    /** A copy only: the menu list's Detach rules, plus the editor's unsaved changes (A63). */
    canDetach: boolean;
    detachDisabledReason: string | null;
    /** The menu actions' "Duplicate as new menu": the list's rules, plus unsaved changes (Decision 1). */
    canDuplicate: boolean;
    duplicateDisabledReason: string | null;
    /** The menu actions' "Delete menu": the list's rules, plus unsaved changes (Decision 1). */
    canDeleteMenu: boolean;
    deleteMenuDisabledReason: string | null;
    /** `permissions.canRead("settings")`: the overrides alert offers "Open settings". */
    canReadSettings: boolean;
}

export interface IMenuEditorPresenter extends EditorHost {
    vm: MenuEditorVm;
    /**
     * Bumped when a rejected save or publish selects the first flagged node: the node form then
     * focuses its first field in error (answer 137). Apart from `vm`, so the form does not render
     * on every vm change.
     */
    readonly focusErrorRequest: number;
    readonly build: BuildStatusPresenter.Interface;
    readonly revisions: RevisionsPresenter.Interface;
    readonly generated: GeneratedRowsPresenter.Interface;
    readonly nodeForm: NodeFormPresenter.Interface;
    /** The selected list node's preview, beside its form (Decision 9). */
    readonly listPreview: ListPreviewPresenter.Interface;
    /** The menu settings drawer (Decision 9). */
    readonly menuSettings: MenuSettingsPresenter.Interface;
    /** The language copies drawer (Decision 5). */
    readonly languageCopies: LanguageCopiesPresenter.Interface;
    /** The "Duplicate as new menu" dialog of the locked identifier (7e Decision 13). */
    readonly duplicate: DuplicateMenuPresenter.Interface;
    /** The copy toolbar's "Detach" dialog (A63). */
    readonly detach: DetachCopyPresenter.Interface;
    /** The menu actions' "Delete menu" dialogs (Decision 1). */
    readonly delete: DeleteMenuPresenter.Interface;
    /** The copy review: flags, filter, marks, sync mode and restore (7f Decision 14). */
    readonly copyEditor: CopyEditorPresenter.Interface;
    /** Opens the language copies drawer for the open menu. */
    openLanguageCopies(): void;
    /**
     * Opens the Detach dialog on the open copy, or on one of the original's copies (the blocked
     * delete dialog); a detach toasts, and of the open copy loads the menu again.
     */
    openDetach(menuId?: string): void;
    /**
     * Opens the delete confirm, or the blocked dialog for an original with copies (Decision 1);
     * `onMenuDeleted` runs once the open menu is deleted.
     */
    openDelete(onMenuDeleted: () => void): void;
    setNotifier(notifier: EditorNotifier): void;
    setNodeTypeConfigs(configs: NodeTypeConfig[]): void;
    /** The settings field registrations, forwarded to `menuSettings` (Decision 18). */
    setSettingsFieldConfigs(configs: SettingsFieldConfig[]): void;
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
    /** Publishes the latest revision; saves first when dirty (Decision 6). */
    publish(): Promise<void>;
    /**
     * The latest revision's id is `publish()` (Decision 6); an older one is a rollback, confirmed
     * first through the revision write dialog (Decision 17).
     */
    publishRevision(revisionId: string, version: number): Promise<void>;
    /** Opens the confirm of an unpublish of the published revision (Decision 17). */
    unpublish(): Promise<void>;
    /** Runs the unpublish or rollback of the revision write dialog. */
    confirmRevisionWrite(): Promise<void>;
    /** After the view's confirm; never rejects, a failure goes to the revisions error. */
    deleteRevision(revisionId: string): Promise<RevisionDeleteOutcome>;
    /** Drops the edits, loads the menu again and closes the dialog. */
    reload(): Promise<void>;
    /** Closes the stale dialog of a menu without edits; the token stays stale (Decision 13). */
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
