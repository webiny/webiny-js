import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { DrawerInspectParams } from "~/admin/editor/presentation/editor/abstractions.js";
import type { WorkflowEditorInitParams } from "~/admin/editor/presentation/editor/abstractions.js";
import type { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import { createEditorViewModel } from "./createEditorViewModel.js";

/*
 * The editor presenter as the step drawer sees it: the draft operations over plain MobX state, so the
 * drawer's reactions fire when the read-only state changes. The commands are mocks.
 */
export class FakeEditorPresenter implements WorkflowEditorPresenter.Interface {
    vm: WorkflowEditorPresenter.ViewModel = createEditorViewModel();
    steps: EditorStep[];
    readOnly = false;
    saving = false;
    errors: StepFieldError[] = [];
    namespace: string | null = "cms.article";
    warnings: StepWarningLine[] = [];
    modelId: string | null = "article";
    inspectRouting: Mock<(params: DrawerInspectParams) => InspectRoutingUseCase.Return> = vi.fn();
    resolveInspectionNames: Mock<(inspection: RoutingInspection) => Promise<InspectionNames>> = vi
        .fn()
        .mockResolvedValue({ users: new Map(), teams: new Map() });
    updateStep: Mock<(stepId: string, patch: EditorStepPatch) => void> = vi.fn();
    closeStep: Mock<() => void> = vi.fn();
    setOpenStepEdited: Mock<(edited: boolean) => void> = vi.fn();
    retryOptions: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    init: Mock<(params: WorkflowEditorInitParams) => Promise<void>> = vi.fn();
    retry: Mock<() => Promise<void>> = vi.fn();
    save: Mock<() => Promise<void>> = vi.fn();
    retrySave: Mock<() => Promise<void>> = vi.fn();
    dismissBanner: Mock<() => void> = vi.fn();
    reloadDuplicate: Mock<() => void> = vi.fn();
    requestDelete: Mock<() => void> = vi.fn();
    createWorkflowForModel: Mock<(modelId: string) => Promise<void>> = vi.fn();
    requestDeleteWorkflowForModel: Mock<(modelId: string) => Promise<void>> = vi.fn();
    selectModel: Mock<(modelId: string) => Promise<void>> = vi.fn();
    createWorkflow: Mock<() => void> = vi.fn();
    setName: Mock<(name: string) => void> = vi.fn();
    openTypePicker: Mock<(index: number) => void> = vi.fn();
    closeTypePicker: Mock<() => void> = vi.fn();
    openStep: Mock<(stepId: string) => void> = vi.fn();
    addStep: Mock<(index: number, type: string) => string | null> = vi.fn();
    moveStep: Mock<(from: number, to: number) => void> = vi.fn();
    requestDeleteStep: Mock<(stepId: string) => void> = vi.fn();
    confirmDialog: Mock<() => Promise<void>> = vi.fn();
    cancelDialog: Mock<() => void> = vi.fn();
    dispose: Mock<() => void> = vi.fn();

    constructor(steps: EditorStep[]) {
        this.steps = steps;
        makeAutoObservable(this, {
            vm: observableRef,
            steps: observableRef,
            errors: observableRef,
            warnings: observableRef,
            inspectRouting: false,
            resolveInspectionNames: false,
            updateStep: false,
            closeStep: false,
            setOpenStepEdited: false,
            retryOptions: false,
            init: false,
            retry: false,
            save: false,
            retrySave: false,
            dismissBanner: false,
            reloadDuplicate: false,
            requestDelete: false,
            createWorkflowForModel: false,
            requestDeleteWorkflowForModel: false,
            selectModel: false,
            createWorkflow: false,
            setName: false,
            openTypePicker: false,
            closeTypePicker: false,
            openStep: false,
            addStep: false,
            moveStep: false,
            requestDeleteStep: false,
            confirmDialog: false,
            cancelDialog: false,
            dispose: false
        });
    }

    getStep(stepId: string): EditorStep | null {
        return this.steps.find(step => step.id === stepId) ?? null;
    }

    getStepFieldErrors(): StepFieldError[] {
        return this.errors;
    }

    isStepReadOnly(): boolean {
        return this.readOnly;
    }

    isSaving(): boolean {
        return this.saving;
    }

    setSaving(saving: boolean): void {
        this.saving = saving;
    }

    getNamespace(): string | null {
        return this.namespace;
    }

    getStepWarnings(): StepWarningLine[] {
        return this.warnings;
    }

    setWarnings(warnings: StepWarningLine[]): void {
        this.warnings = warnings;
    }

    getModelId(): string | null {
        return this.modelId;
    }

    setSteps(steps: EditorStep[]): void {
        this.steps = steps;
    }

    setReadOnly(readOnly: boolean): void {
        this.readOnly = readOnly;
    }
}
