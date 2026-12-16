import { createAbstraction } from "@webiny/feature/admin";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { EditorDialogIcon } from "./EditorDialogIcon.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { StepDetailRow } from "~/admin/editor/model/StepDetailRow.js";
import type { RoutingStepConfig } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { StepTypeOption } from "~/admin/editor/model/StepTypeOptions.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";

export interface WorkflowEditorInitParams {
    app: WorkflowEditorAppAdapter;
    initialModelId?: string;
}

export type WorkflowEditorStatus = "loading" | "ready" | "failed" | "noAccess";

export type WorkflowEditorDetailKind = "none" | "loading" | "empty" | "workflow";

export interface WorkflowHeaderVm {
    name: string;
    nameError: string | null;
    appliesTo: string;
    dirty: boolean;
    saving: boolean;
    canSave: boolean;
    canDelete: boolean;
}

export interface EmptyWorkflowVm {
    title: string;
    description: string;
}

export interface OptionsBannerVm {
    message: string;
}

export interface StepCardVm {
    id: string;
    number: number;
    title: string;
    color: string;
    typeLabel: string;
    type: string;
    summary: string;
    details: StepDetailRow[];
    description: string | null;
    readOnly: boolean;
    warnings: StepWarningLine[];
    error: string | null;
    errorIndex: number;
    canMoveUp: boolean;
    canMoveDown: boolean;
}

export interface WorkflowFlowVm {
    steps: StepCardVm[];
    stepsError: string | null;
    modelName: string;
}

export interface TypePickerVm {
    index: number;
    options: StepTypeOption[];
}

export interface ScrollRequestVm {
    stepId: string;
    nonce: number;
}

export interface DrawerInspectParams {
    stepConfig: RoutingStepConfig;
    requesterId: string;
    folderId: string | null;
}

export interface DialogReviewVm {
    reviewId: string;
    title: string;
    position: string;
    url: string;
}

export type WorkflowEditorDialogKind =
    | "discardChanges"
    | "deleteStep"
    | "conflict"
    | "deleted"
    | "deleteWorkflow"
    | "blockedDelete"
    | "reloadWorkflow";

export interface WorkflowEditorDialogVm {
    kind: WorkflowEditorDialogKind;
    testId: string;
    dismissible: boolean;
    icon: EditorDialogIcon;
    title: string;
    body: string;
    note: string | null;
    reviews: DialogReviewVm[];
    confirmLabel: string | null;
    cancelLabel: string;
    destructive: boolean;
    cancelDestructive: boolean;
    busy: boolean;
}

export type SaveBannerKind = "message" | "duplicate" | "transport";

export interface SaveBannerVm {
    kind: SaveBannerKind;
    title: string | null;
    message: string;
    canReload: boolean;
    canRetry: boolean;
    dismissible: boolean;
}

export interface IWorkflowEditorViewModel {
    status: WorkflowEditorStatus;
    error: string | null;
    detail: WorkflowEditorDetailKind;
    header: WorkflowHeaderVm | null;
    empty: EmptyWorkflowVm | null;
    flow: WorkflowFlowVm;
    typePicker: TypePickerVm | null;
    openStepId: string | null;
    scrollRequest: ScrollRequestVm | null;
    optionsBanner: OptionsBannerVm | null;
    saveBanner: SaveBannerVm | null;
    dialog: WorkflowEditorDialogVm | null;
}

export interface IWorkflowEditorPresenter {
    readonly vm: IWorkflowEditorViewModel;
    init(params: WorkflowEditorInitParams): Promise<void>;
    retry(): Promise<void>;
    retryOptions(): Promise<void>;
    save(): Promise<void>;
    retrySave(): Promise<void>;
    dismissBanner(): void;
    reloadDuplicate(): void;
    requestDelete(): void;
    createWorkflowForModel(modelId: string): Promise<void>;
    requestDeleteWorkflowForModel(modelId: string): Promise<void>;
    selectModel(modelId: string): Promise<void>;
    createWorkflow(): void;
    setName(name: string): void;
    openTypePicker(index: number): void;
    closeTypePicker(): void;
    openStep(stepId: string): void;
    closeStep(): void;
    addStep(index: number, type: string): string | null;
    moveStep(from: number, to: number): void;
    requestDeleteStep(stepId: string): void;
    getStep(stepId: string): EditorStep | null;
    updateStep(stepId: string, patch: EditorStepPatch): void;
    getStepFieldErrors(stepId: string): StepFieldError[];
    setOpenStepEdited(edited: boolean): void;
    isStepReadOnly(stepId: string): boolean;
    isSaving(): boolean;
    getNamespace(): string | null;
    getStepWarnings(stepId: string): StepWarningLine[];
    getModelId(): string | null;
    inspectRouting(params: DrawerInspectParams): InspectRoutingUseCase.Return;
    resolveInspectionNames(inspection: RoutingInspection): Promise<InspectionNames>;
    confirmDialog(): Promise<void>;
    cancelDialog(): void;
    dispose(): void;
}

export const WorkflowEditorPresenter = createAbstraction<IWorkflowEditorPresenter>(
    "Workflows/WorkflowEditorPresenter"
);

export namespace WorkflowEditorPresenter {
    export type Interface = IWorkflowEditorPresenter;
    export type ViewModel = IWorkflowEditorViewModel;
}
