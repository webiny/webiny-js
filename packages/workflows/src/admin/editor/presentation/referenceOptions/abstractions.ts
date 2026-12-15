import { createAbstraction } from "@webiny/feature/admin";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { WorkflowDraft } from "~/admin/editor/model/WorkflowDraft.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";

// The state of the saved-reference resolution, for the pickers' neutral label (R298).
export interface ReferencesStatus {
    loading: boolean;
    failed: boolean;
}

export interface WorkflowTeamOptions {
    // The last search's results.
    results: WorkflowTeamSummary[];
    // The results as picker options, already limited by the picker (R282).
    options: PickerOption[];
    // Every team seen by id: resolved at load and from every search.
    known: WorkflowTeamSummary[];
    loading: boolean;
    failed: boolean;
}

// The user list of a picker: the last search's results, every user seen by id, and its state (R307).
export interface UserOptionsState {
    items: WorkflowUserSummary[];
    // Every user seen by id (resolved at load and from every search), so a chosen value keeps its name.
    selected: WorkflowUserSummary[];
    loading: boolean;
    failed: boolean;
}

// The app's folder list of the open model (R292).
export interface FolderOptionsState {
    items: AppFolder[];
    loading: boolean;
    failed: boolean;
}

// What the lookups need from the open model: the app, its id and the draft whose steps hold the references.
export interface ReferenceOptionsContext {
    app: WorkflowEditorAppAdapter;
    modelId: string;
    draft: WorkflowDraft;
}

export interface IReferenceOptionsViewModel {
    teams: WorkflowTeamOptions;
    users: UserOptionsState;
    folders: FolderOptionsState;
    // The folder type of the open model (`cms:<modelId>`, `wb:page`) from the app adapter (R292).
    folderType: string;
    // The resolved users, rule teams and folders of the open workflow (R298); replaced, never mutated.
    references: RuleReferences;
    // Whether a resolution run is in flight and whether the last one left ids unresolved.
    referencesStatus: ReferencesStatus;
    // A team, reference or folder lookup failed (the options banner, R284).
    failed: boolean;
}

export interface IReferenceOptionsPresenter {
    readonly vm: IReferenceOptionsViewModel;
    // The members of the step's reviewing teams for the rule target picker (R286, R307).
    getTargetMembers(stepTeamIds: string[]): UserOptionsState;
    // Starts the lookups of a model that was just opened: nothing resolved, no folder list.
    reset(context: ReferenceOptionsContext): void;
    searchTeams(search: string): void;
    retryTeams(): Promise<void>;
    searchUsers(search: string): void;
    retryUsers(): void;
    searchTargetMembers(stepTeamIds: string[], search: string): void;
    retryTargetMembers(stepTeamIds: string[]): void;
    // Resolves only the ids that are still unresolved, and loads the folder list again after a failure.
    retryReferences(): void;
    // Loads the folder list when the draft has a People step; the load is shared and cached.
    loadFoldersForPeopleSteps(): void;
    // The folders, the team names and the references of the draft that was just loaded.
    resolveOpenWorkflow(): Promise<void>;
    // The references of the draft, after a step changed.
    resolveReferences(): Promise<void>;
    // Drops the references the saved draft no longer holds, then resolves what is missing.
    pruneToDraft(): void;
    // The team names and references again, and the team search when it failed (the options banner's retry).
    retryLookups(): Promise<void>;
    // The names of an inspection's candidates, skipped people and narrowed team: the maps first, then
    // only the unknown ids; a failed lookup resolves with what is known (R301).
    resolveInspectionNames(inspection: RoutingInspection): Promise<InspectionNames>;
    dispose(): void;
}

export const ReferenceOptionsPresenter = createAbstraction<IReferenceOptionsPresenter>(
    "Workflows/ReferenceOptionsPresenter"
);

export namespace ReferenceOptionsPresenter {
    export type Interface = IReferenceOptionsPresenter;
    export type ViewModel = IReferenceOptionsViewModel;
}
