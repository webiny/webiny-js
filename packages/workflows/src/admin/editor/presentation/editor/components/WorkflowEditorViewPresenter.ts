import type { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";

export type WorkflowEditorViewPresenter = Pick<
    WorkflowEditorPresenter.Interface,
    | "vm"
    | "retry"
    | "retryOptions"
    | "createWorkflowForModel"
    | "requestDeleteWorkflowForModel"
    | "selectModel"
    | "createWorkflow"
    | "setName"
    | "save"
    | "retrySave"
    | "dismissBanner"
    | "reloadDuplicate"
    | "requestDelete"
    | "openTypePicker"
    | "closeTypePicker"
    | "addStep"
    | "moveStep"
    | "requestDeleteStep"
    | "confirmDialog"
    | "openStep"
    | "closeStep"
    | "cancelDialog"
>;
