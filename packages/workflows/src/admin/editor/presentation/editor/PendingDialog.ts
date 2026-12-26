import type { WorkflowEditorDialogVm } from "./abstractions.js";

export interface SwitchModelAction {
    kind: "switchModel";
    modelId: string;
}

export interface RemoveStepAction {
    kind: "removeStep";
    stepId: string;
}

export interface ReloadAction {
    kind: "reload";
}

export interface ReloadDuplicateAction {
    kind: "reloadDuplicate";
    workflowId: string;
}

export interface SaveAsNewAction {
    kind: "saveAsNew";
}

export interface DeleteWorkflowAction {
    kind: "deleteWorkflow";
}

export interface CloseAction {
    kind: "close";
}

export type PendingAction =
    | SwitchModelAction
    | RemoveStepAction
    | ReloadAction
    | ReloadDuplicateAction
    | SaveAsNewAction
    | DeleteWorkflowAction
    | CloseAction;

export interface PendingDialog {
    vm: WorkflowEditorDialogVm;
    action: PendingAction;
}
