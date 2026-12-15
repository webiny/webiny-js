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

export interface ReferencesStatus {
    loading: boolean;
    failed: boolean;
}

export interface WorkflowTeamOptions {
    results: WorkflowTeamSummary[];
    options: PickerOption[];
    known: WorkflowTeamSummary[];
    loading: boolean;
    failed: boolean;
}

export interface UserOptionsState {
    items: WorkflowUserSummary[];
    selected: WorkflowUserSummary[];
    loading: boolean;
    failed: boolean;
}

export interface FolderOptionsState {
    items: AppFolder[];
    loading: boolean;
    failed: boolean;
}

export interface ReferenceOptionsContext {
    app: WorkflowEditorAppAdapter;
    modelId: string;
    draft: WorkflowDraft;
}

export interface IReferenceOptionsViewModel {
    teams: WorkflowTeamOptions;
    users: UserOptionsState;
    folders: FolderOptionsState;
    folderType: string;
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
    failed: boolean;
}

export interface IReferenceOptionsPresenter {
    readonly vm: IReferenceOptionsViewModel;
    getTargetMembers(stepTeamIds: string[]): UserOptionsState;
    reset(context: ReferenceOptionsContext): void;
    searchTeams(search: string): void;
    retryTeams(): Promise<void>;
    searchUsers(search: string): void;
    retryUsers(): void;
    searchTargetMembers(stepTeamIds: string[], search: string): void;
    retryTargetMembers(stepTeamIds: string[]): void;
    retryReferences(): void;
    loadFoldersForPeopleSteps(): void;
    resolveOpenWorkflow(): Promise<void>;
    resolveReferences(): Promise<void>;
    pruneToDraft(): void;
    retryLookups(): Promise<void>;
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
