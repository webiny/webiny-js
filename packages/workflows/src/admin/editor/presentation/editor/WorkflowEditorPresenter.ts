import { makeAutoObservable } from "mobx";
import { validateWorkflowDraft } from "~/admin/editor/model/validateWorkflowDraft.js";
import type { WorkflowDraftErrors } from "~/admin/editor/model/StepFieldError.js";
import { WorkflowEditorToasts } from "~/admin/editor/toasts/abstractions.js";
import type { DialogReviewVm } from "./abstractions.js";
import type { SaveBannerVm } from "./abstractions.js";
import { blockedDeleteDialog } from "./dialogs/blockedDeleteDialog.js";
import { conflictDialog } from "./dialogs/conflictDialog.js";
import { deleteWorkflowDialog } from "./dialogs/deleteWorkflowDialog.js";
import { deletedDialog } from "./dialogs/deletedDialog.js";
import { reloadWorkflowDialog } from "./dialogs/reloadWorkflowDialog.js";
import { duplicateBannerMessage } from "./duplicateBannerMessage.js";
import { formatAppliesTo } from "./formatAppliesTo.js";
import { mapSaveError } from "./mapSaveError.js";
import type { SaveFailure } from "./mapSaveError.js";
import type { ValidationFailure } from "./mapSaveError.js";
import { readBlockedDeleteData } from "./readBlockedDeleteData.js";
import type { SaveBannerState } from "./SaveBannerState.js";
import { toMessageBanner } from "./toMessageBanner.js";
import { observableRef } from "mobx";
import { DomainError, Result } from "@webiny/feature/admin";
import { IdentityContext } from "@webiny/app-admin/features/security/IdentityContext/abstractions.js";
import { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { WorkflowDraft } from "~/admin/editor/model/WorkflowDraft.js";
import { getWorkflowsPermissionSet } from "~/admin/review/domain/getWorkflowsPermissionSet.js";
import { WorkflowEditorPresenter as Abstraction } from "./abstractions.js";
import type { EmptyWorkflowVm } from "./abstractions.js";
import type { OptionsBannerVm } from "./abstractions.js";
import type { WorkflowEditorDetailKind } from "./abstractions.js";
import type { WorkflowEditorDialogVm } from "./abstractions.js";
import type { WorkflowEditorInitParams } from "./abstractions.js";
import type { WorkflowEditorStatus } from "./abstractions.js";
import type { WorkflowHeaderVm } from "./abstractions.js";
import type { DrawerInspectParams } from "./abstractions.js";
import { OPTIONS_FAILURE_MESSAGE } from "./constants.js";
import { discardChangesDialog } from "./dialogs/discardChangesDialog.js";
import type { PendingDialog } from "./PendingDialog.js";
import { generateAlphaNumericId } from "@webiny/utils/generateId.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { createNewStep } from "~/admin/editor/model/createNewStep.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import { getStepDetails } from "~/admin/editor/model/getStepDetails.js";
import { getStepSummary } from "~/admin/editor/model/getStepSummary.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import { getStepTypeOptions } from "~/admin/editor/model/getStepTypeOptions.js";
import type { StepTypeOption } from "~/admin/editor/model/getStepTypeOptions.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import { getStepWarnings } from "~/admin/editor/model/getStepWarnings.js";
import type { StepContext } from "~/admin/editor/model/StepContext.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { StepValidationErrors } from "~/admin/editor/model/StepFieldError.js";
import type { ScrollRequestVm } from "./abstractions.js";
import type { TypePickerVm } from "./abstractions.js";
import type { WorkflowFlowVm } from "./abstractions.js";
import { buildStepCardVm } from "./buildStepCardVm.js";
import { getRuleErrorsFromSave } from "./getRuleErrorsFromSave.js";
import { getStepRuleIds } from "~/admin/editor/model/getStepRuleIds.js";
import { deleteStepDialog } from "./dialogs/deleteStepDialog.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";
import { ModelPanelPresenter } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import type { ModelPanelContext } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";

class WorkflowEditorPresenterImpl implements Abstraction.Interface {
    private params: WorkflowEditorInitParams | null = null;
    private noAccess = false;
    // The message of a workflow that did not load; the editor is `failed` while it is set.
    private openError: string | null = null;
    // The model whose workflow did not load, reopened by `retry`.
    private failedModelId: string | null = null;
    private detail: WorkflowEditorDetailKind = "none";
    private draft = new WorkflowDraft();
    private nameError: string | null = null;
    private saving = false;
    private saveBanner: SaveBannerState | null = null;
    private pending: PendingDialog | null = null;
    private dialogBusy = false;
    private typePickerIndex: number | null = null;
    private openStepId: string | null = null;
    // The open step's drawer holds edits not yet applied to the draft (they reach it on Done).
    private openStepEdited = false;
    private stepsError: string | null = null;
    private stepErrors: StepValidationErrors[] = [];
    private scrollRequest: ScrollRequestVm | null = null;
    // Generations: every init, dispose and open starts a new one and an older response is ignored.
    private runToken = 0;
    private selectToken = 0;

    constructor(
        private panel: ModelPanelPresenter.Interface,
        private options: EditorOptionsPresenter.Interface,
        private referenceOptions: ReferenceOptionsPresenter.Interface,
        private getWorkflowUseCase: GetWorkflowUseCase.Interface,
        private storeWorkflowUseCase: StoreWorkflowUseCase.Interface,
        private deleteWorkflowUseCase: DeleteWorkflowUseCase.Interface,
        private inspectRoutingUseCase: InspectRoutingUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private toasts: WorkflowEditorToasts.Interface
    ) {
        makeAutoObservable<
            WorkflowEditorPresenterImpl,
            | "panel"
            | "options"
            | "referenceOptions"
            | "getWorkflowUseCase"
            | "storeWorkflowUseCase"
            | "deleteWorkflowUseCase"
            | "inspectRoutingUseCase"
            | "identityContext"
            | "toasts"
            | "params"
            | "failedModelId"
            | "stepErrors"
            | "scrollRequest"
            | "saveBanner"
            | "draft"
            | "pending"
            | "runToken"
            | "selectToken"
        >(this, {
            panel: false,
            options: false,
            referenceOptions: false,
            getWorkflowUseCase: false,
            storeWorkflowUseCase: false,
            deleteWorkflowUseCase: false,
            inspectRoutingUseCase: false,
            identityContext: false,
            toasts: false,
            params: observableRef,
            failedModelId: false,
            stepErrors: observableRef,
            scrollRequest: observableRef,
            saveBanner: observableRef,
            draft: false,
            pending: observableRef,
            runToken: false,
            selectToken: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const status = this.status;
        return {
            status,
            error: status === "failed" ? this.loadError : null,
            detail: this.detail,
            header: this.buildHeader(),
            empty: this.buildEmpty(),
            flow: this.buildFlow(),
            typePicker: this.buildTypePicker(),
            openStepId: this.openStepId,
            scrollRequest: this.scrollRequest,
            optionsBanner: this.buildOptionsBanner(),
            saveBanner: this.buildSaveBanner(),
            dialog: this.buildDialog()
        };
    }

    private get status(): WorkflowEditorStatus {
        if (this.noAccess) {
            return "noAccess";
        }
        if (this.openError !== null) {
            return "failed";
        }
        return this.panel.listStatus;
    }

    private get loadError(): string | null {
        if (this.openError !== null) {
            return this.openError;
        }
        return this.panel.listError;
    }

    async init(params: WorkflowEditorInitParams): Promise<void> {
        this.dispose();
        this.params = params;
        const token = this.runToken;

        const identity = this.identityContext.getIdentity();
        const permissions = getWorkflowsPermissionSet(identity);
        if (!permissions.editor) {
            this.noAccess = true;
            return;
        }

        await params.app.init();
        if (token !== this.runToken) {
            return;
        }

        // The rows show as soon as the models arrive, while the option lists may still load: a
        // model the admin opens in that time wins over the first one, which is opened only when
        // nothing was opened since this run began.
        const selection = this.selectToken;
        const context: ModelPanelContext = {
            app: params.app,
            draft: this.draft,
            isBusy: () => this.saving || this.dialogBusy
        };
        await Promise.all([this.panel.init(context), this.options.load()]);
        if (token !== this.runToken || this.status !== "ready" || selection !== this.selectToken) {
            return;
        }
        let requested: WorkflowModelRow | null = null;
        if (params.initialModelId !== undefined) {
            requested = this.panel.findRow(params.initialModelId);
        }
        const first = requested ?? this.panel.firstRow;
        if (first) {
            await this.openModel(first.modelId);
        }
    }

    async retry(): Promise<void> {
        const params = this.params;
        if (params === null || this.status !== "failed") {
            return;
        }
        const modelId = this.failedModelId;
        await this.init(params);
        // A model that is not on the first page cannot be reopened; the first model stays open.
        if (modelId !== null && this.vm.status === "ready") {
            await this.selectModel(modelId);
        }
    }

    async retryOptions(): Promise<void> {
        await this.options.load();
        await this.referenceOptions.retryLookups();
    }

    async save(): Promise<void> {
        if (this.saving || this.dialogBusy || !this.draft.isDirty || this.detail !== "workflow") {
            return;
        }
        this.saveBanner = null;
        const errors = validateWorkflowDraft({
            name: this.draft.name,
            steps: this.draft.steps,
            automations: this.options.vm.automations.items,
            aiEditable: this.options.isAiEditable(),
            references: this.referenceOptions.vm.references,
            reviewAvailable: this.options.isReviewAvailable(),
            baselineSteps: this.draft.baselineSteps
        });
        const invalid =
            errors.name !== null || errors.steps !== null || errors.stepErrors.length > 0;
        this.applyClientErrors(errors);
        if (invalid) {
            const message =
                errors.stepErrors.length > 0
                    ? "Fix the highlighted steps before saving."
                    : "Fix the highlighted fields before saving.";
            this.toasts.error(message);
            return;
        }
        await this.persist(this.draft.savedOn, "Workflow saved");
    }

    async retrySave(): Promise<void> {
        this.toasts.info("Retrying…");
        await this.save();
    }

    dismissBanner(): void {
        this.saveBanner = null;
    }

    reloadDuplicate(): void {
        const banner = this.saveBanner;
        const row = this.panel.selectedRow;
        if (
            banner === null ||
            banner.kind !== "duplicate" ||
            row === null ||
            this.pending !== null
        ) {
            return;
        }
        this.pending = {
            vm: reloadWorkflowDialog({ modelName: row.name, workflowName: banner.workflowName }),
            action: { kind: "reloadDuplicate", workflowId: banner.workflowId }
        };
    }

    requestDelete(): void {
        const row = this.panel.selectedRow;
        if (
            row === null ||
            !this.draft.isOpen ||
            this.draft.isNew ||
            this.saving ||
            this.dialogBusy ||
            this.pending !== null
        ) {
            return;
        }
        this.pending = {
            vm: deleteWorkflowDialog({ workflowName: this.draft.name, modelName: row.name }),
            action: { kind: "deleteWorkflow" }
        };
    }

    async createWorkflowForModel(modelId: string): Promise<void> {
        if (this.saving || this.dialogBusy || this.pending !== null) {
            return;
        }
        await this.selectModel(modelId);
        const selected = this.panel.selectedRow;
        if (selected !== null && selected.modelId === modelId) {
            this.createWorkflow();
        }
    }

    async requestDeleteWorkflowForModel(modelId: string): Promise<void> {
        if (this.saving || this.dialogBusy || this.pending !== null) {
            return;
        }
        await this.selectModel(modelId);
        const selected = this.panel.selectedRow;
        if (selected !== null && selected.modelId === modelId) {
            this.requestDelete();
        }
    }

    async selectModel(modelId: string): Promise<void> {
        // A model switch while a store call is in flight would drop its answer.
        if (this.saving) {
            return;
        }
        const selected = this.panel.selectedRow;
        if (selected !== null && selected.modelId === modelId) {
            return;
        }
        if (this.draft.isDirty) {
            const row = this.panel.findRow(modelId);
            if (row) {
                this.pending = {
                    vm: discardChangesDialog(this.draft.name),
                    action: { kind: "switchModel", modelId }
                };
            }
            return;
        }
        await this.openModel(modelId);
    }

    createWorkflow(): void {
        const row = this.panel.selectedRow;
        if (row === null || this.detail !== "empty") {
            return;
        }
        this.draft.startNew({
            id: generateAlphaNumericId(),
            name: `${row.name} review`,
            models: [row.model]
        });
        this.detail = "workflow";
    }

    setName(name: string): void {
        // An edit during a store call would be discarded by its answer.
        if (this.saving) {
            return;
        }
        this.draft.setName(name);
        this.nameError = null;
    }

    openTypePicker(index: number): void {
        if (this.detail !== "workflow") {
            return;
        }
        this.typePickerIndex = index;
    }

    closeTypePicker(): void {
        this.typePickerIndex = null;
    }

    openStep(stepId: string): void {
        if (this.detail !== "workflow") {
            return;
        }
        if (this.draft.steps.some(step => step.id === stepId)) {
            this.openStepId = stepId;
        }
    }

    closeStep(): void {
        this.openStepId = null;
        this.openStepEdited = false;
    }

    setOpenStepEdited(edited: boolean): void {
        this.openStepEdited = edited;
    }

    addStep(index: number, type: string): string | null {
        const option = this.getTypeOptions().find(item => item.type === type);
        if (!option || !option.addable || this.detail !== "workflow" || this.saving) {
            return null;
        }
        const step = createNewStep({
            id: generateAlphaNumericId(),
            type,
            transports: this.options.vm.transports.items
        });
        this.draft.addStep(index, step);
        this.stepsError = null;
        this.typePickerIndex = null;
        this.openStepId = step.id;
        this.referenceOptions.loadFoldersForPeopleSteps();
        return step.id;
    }

    moveStep(from: number, to: number): void {
        if (this.saving) {
            return;
        }
        this.draft.moveStep(from, to);
    }

    requestDeleteStep(stepId: string): void {
        const step = this.draft.steps.find(item => item.id === stepId);
        if (!step || this.saving) {
            return;
        }
        this.pending = {
            vm: deleteStepDialog(step.title),
            action: { kind: "removeStep", stepId }
        };
    }

    getStep(stepId: string): EditorStep | null {
        const step = this.draft.steps.find(item => item.id === stepId);
        return step ?? null;
    }

    updateStep(stepId: string, patch: EditorStepPatch): void {
        if (this.saving) {
            return;
        }
        this.draft.updateStep(stepId, patch);
        this.clearStepErrors(stepId);
        void this.referenceOptions.resolveReferences();
    }

    getStepFieldErrors(stepId: string): StepFieldError[] {
        const entry = this.stepErrors.find(item => item.stepId === stepId);
        return entry ? entry.errors : [];
    }

    getStepWarnings(stepId: string): StepWarningLine[] {
        const step = this.getStep(stepId);
        if (step === null) {
            return [];
        }
        const context = this.getStepContext(step, this.options.isAiEditable());
        return getStepWarnings(step, context);
    }

    isStepReadOnly(stepId: string): boolean {
        const step = this.getStep(stepId);
        return step === null
            ? false
            : StepType.from(step.type, this.options.vm.stepTypes.items).isReadOnly();
    }

    isSaving(): boolean {
        return this.saving;
    }

    getNamespace(): string | null {
        const row = this.panel.selectedRow;
        return row === null ? null : row.model;
    }

    getModelId(): string | null {
        const row = this.panel.selectedRow;
        return row === null ? null : row.modelId;
    }

    async inspectRouting(params: DrawerInspectParams): InspectRoutingUseCase.Return {
        const init = this.params;
        if (init === null) {
            return Result.fail(new DomainError({ message: "The editor is not open." }));
        }
        const modelId = this.getModelId();
        return this.inspectRoutingUseCase.execute({
            app: init.app.appKind,
            stepConfig: params.stepConfig,
            requesterId: params.requesterId,
            folderId: params.folderId,
            modelId
        });
    }

    async resolveInspectionNames(inspection: RoutingInspection): Promise<InspectionNames> {
        return this.referenceOptions.resolveInspectionNames(inspection);
    }

    async confirmDialog(): Promise<void> {
        const pending = this.pending;
        if (pending === null || this.dialogBusy) {
            return;
        }
        const action = pending.action;
        if (action.kind === "switchModel") {
            if (this.panel.findRow(action.modelId) === null) {
                // A search replaced the rows while the dialog was open: there is nothing to open.
                this.pending = null;
                return;
            }
            await this.openModel(action.modelId);
            return;
        }
        if (action.kind === "removeStep") {
            this.applyRemoveStep(action.stepId);
            return;
        }
        if (action.kind === "reload") {
            await this.loadWorkflowInto(this.draft.id, "Loaded the latest version");
            return;
        }
        if (action.kind === "reloadDuplicate") {
            await this.loadWorkflowInto(action.workflowId, null);
            return;
        }
        if (action.kind === "saveAsNew") {
            this.draft.detachBaseline();
            this.pending = null;
            await this.persist(null, "Saved as a new workflow");
            return;
        }
        if (action.kind === "deleteWorkflow") {
            await this.deleteCurrent();
            return;
        }
        // The blocked delete dialog has no primary button.
        this.pending = null;
    }

    cancelDialog(): void {
        // A busy dialog is mid-action (a reload or a delete): its buttons do nothing.
        if (this.dialogBusy) {
            return;
        }
        const pending = this.pending;
        // The deleted dialog's secondary button discards the draft (QBZ-94). The store that found
        // the workflow gone already cleared the review UI's cached list (R350).
        if (pending !== null && pending.action.kind === "saveAsNew") {
            this.applyDiscardedDraft();
            return;
        }
        this.pending = null;
    }

    dispose(): void {
        this.runToken += 1;
        this.selectToken += 1;
        this.panel.dispose();
        this.options.dispose();
        this.referenceOptions.dispose();
        this.params = null;
        this.noAccess = false;
        this.openError = null;
        this.failedModelId = null;
        this.detail = "none";
        this.draft.reset(null);
        this.nameError = null;
        this.saving = false;
        this.saveBanner = null;
        this.pending = null;
        this.dialogBusy = false;
        this.typePickerIndex = null;
        this.openStepId = null;
        this.stepsError = null;
        this.stepErrors = [];
        this.scrollRequest = null;
    }

    private buildHeader(): WorkflowHeaderVm | null {
        const params = this.params;
        const row = this.panel.selectedRow;
        if (this.detail !== "workflow" || params === null || row === null) {
            return null;
        }
        const draftDirty = this.draft.isDirty;
        // Edits still in the open drawer are unsaved too: the leave guard and the tag cover them.
        const stepEdited = this.openStepEdited && this.openStepId !== null;

        return {
            name: this.draft.name,
            nameError: this.nameError,
            appliesTo: formatAppliesTo({
                modelName: row.name,
                appLabel: params.app.appliesToLabel,
                createdBy: this.draft.createdBy,
                createdOn: this.draft.createdOn
            }),
            dirty: draftDirty || stepEdited,
            saving: this.saving,
            canSave: draftDirty && !this.saving,
            canDelete: !this.draft.isNew && !this.saving && !this.dialogBusy
        };
    }

    private buildEmpty(): EmptyWorkflowVm | null {
        const row = this.panel.selectedRow;
        if (this.detail !== "empty" || row === null) {
            return null;
        }
        return {
            title: `${row.name} has no workflow`,
            description: `Add a workflow to require a review before ${row.name} content can be published.`
        };
    }

    private buildOptionsBanner(): OptionsBannerVm | null {
        if (this.status !== "ready") {
            return null;
        }
        const lists = this.options.vm;
        const statuses = [
            lists.stepTypes.status,
            lists.automations.status,
            lists.transports.status,
            lists.aiModels.status,
            lists.aiTools.status
        ];
        const failed = statuses.includes("failed") || this.referenceOptions.vm.failed;
        if (failed) {
            return { message: OPTIONS_FAILURE_MESSAGE };
        }
        return null;
    }

    private buildSaveBanner(): SaveBannerVm | null {
        const banner = this.saveBanner;
        if (banner === null) {
            return null;
        }
        if (banner.kind === "transport") {
            return {
                kind: "transport",
                title: "Could not save the workflow",
                message: "The server did not respond, so nothing was saved. Your changes are kept.",
                canReload: false,
                canRetry: true,
                dismissible: true
            };
        }
        return {
            kind: banner.kind,
            title: null,
            message: banner.message,
            canReload: banner.kind === "duplicate",
            canRetry: false,
            dismissible: false
        };
    }

    private buildDialog(): WorkflowEditorDialogVm | null {
        if (this.pending === null) {
            return null;
        }
        return { ...this.pending.vm, busy: this.dialogBusy };
    }

    private buildFlow(): WorkflowFlowVm {
        if (this.detail !== "workflow") {
            return { steps: [], stepsError: null, modelName: "" };
        }
        const stepTypes = this.options.vm.stepTypes.items;
        const aiEditable = StepType.from(AI_STEP_TYPE, stepTypes).isEditable();
        const count = this.draft.steps.length;
        const steps = this.draft.steps.map((step, index) => {
            const context = this.getStepContext(step, aiEditable);
            const entry = this.stepErrors.find(item => item.stepId === step.id);
            return buildStepCardVm({
                step,
                index,
                count,
                typeLabel: StepType.from(step.type, stepTypes).label,
                summary: getStepSummary(step, context),
                details: getStepDetails(step, context),
                warnings: getStepWarnings(step, context),
                errors: entry ? entry.errors : [],
                ruleIds: getStepRuleIds(step),
                readOnly: StepType.from(step.type, stepTypes).isReadOnly()
            });
        });

        const row = this.panel.selectedRow;
        return { steps, stepsError: this.stepsError, modelName: row === null ? "" : row.name };
    }

    private buildTypePicker(): TypePickerVm | null {
        if (this.typePickerIndex === null || this.detail !== "workflow") {
            return null;
        }
        return { index: this.typePickerIndex, options: this.getTypeOptions() };
    }

    private getTypeOptions(): StepTypeOption[] {
        const params = this.params;
        const row = this.panel.selectedRow;
        if (params === null || row === null) {
            return [];
        }
        return getStepTypeOptions({
            stepTypes: this.options.vm.stepTypes.items,
            automations: this.options.vm.automations.items,
            namespace: row.model,
            appKind: params.app.appKind
        });
    }

    private getStepContext(step: EditorStep, aiEditable: boolean): StepContext {
        const lists = this.options.vm;
        const aiModelsReady = lists.aiModels.status === "ready";
        const aiToolsReady = lists.aiTools.status === "ready";
        const lookups = this.referenceOptions.vm;

        return {
            teams: lookups.teams.known,
            automations: lists.automations.items,
            automationsLoaded: lists.automations.status === "ready",
            aiModels: aiModelsReady ? lists.aiModels.items : null,
            aiTools: aiToolsReady ? lists.aiTools.items : null,
            aiEditable,
            baselineStep: this.draft.getBaselineStep(step.id),
            references: lookups.references,
            reviewAvailable: this.options.isReviewAvailable()
        };
    }

    private async openModel(modelId: string): Promise<void> {
        const params = this.params;
        const row = this.panel.findRow(modelId);
        if (params === null || !row) {
            return;
        }
        const token = this.beginOpen(row, params);
        if (row.workflow === null) {
            return;
        }
        const result = await this.getWorkflowUseCase.execute({
            app: params.app.appKind,
            id: row.workflow.id
        });
        if (token !== this.selectToken) {
            return;
        }
        if (result.isFail()) {
            this.applyOpenFailure(result.error, row.modelId);
            return;
        }
        this.applyLoadedWorkflow(result.value, row.modelId);
        await this.referenceOptions.resolveOpenWorkflow();
    }

    private beginOpen(row: WorkflowModelRow, params: WorkflowEditorInitParams): number {
        this.selectToken += 1;
        this.panel.select(row.modelId);
        this.referenceOptions.reset({ app: params.app, modelId: row.modelId, draft: this.draft });
        this.draft.reset(null);
        this.nameError = null;
        this.pending = null;
        this.dialogBusy = false;
        this.saving = false;
        this.saveBanner = null;
        this.typePickerIndex = null;
        this.openStepId = null;
        this.stepsError = null;
        this.stepErrors = [];
        this.scrollRequest = null;
        this.detail = row.workflow === null ? "empty" : "loading";
        return this.selectToken;
    }

    private applyLoadedWorkflow(workflow: EditorWorkflow, modelId: string): void {
        this.draft.reset(workflow);
        this.detail = "workflow";
        this.panel.bindWorkflow(modelId, {
            id: workflow.id,
            name: workflow.name,
            stepCount: workflow.steps.length
        });
    }

    private applyOpenFailure(error: GetWorkflowUseCase.Error, modelId: string): void {
        if (error.is(WorkflowErrorCode.NotFound)) {
            // The bound workflow was deleted since the list was read: the model has none.
            this.panel.bindWorkflow(modelId, null);
            this.detail = "empty";
            return;
        }
        this.failedModelId = modelId;
        this.openError = error.message;
    }

    private applyRemoveStep(stepId: string): void {
        this.draft.removeStep(stepId);
        this.clearStepErrors(stepId);
        if (this.openStepId === stepId) {
            this.openStepId = null;
        }
        this.pending = null;
    }

    private clearStepErrors(stepId: string): void {
        this.stepErrors = this.stepErrors.filter(item => item.stepId !== stepId);
    }

    private async persist(savedOn: string | null, successTitle: string): Promise<void> {
        const params = this.params;
        if (params === null) {
            return;
        }
        const token = this.beginSave();
        // Only the store call maps to a save failure.
        const result = await this.storeWorkflowUseCase.execute({
            app: params.app.appKind,
            data: this.draft.toInput(),
            savedOn
        });
        if (result.isFail()) {
            try {
                if (token !== this.selectToken) {
                    return;
                }
                const failure = mapSaveError(result.error);
                await this.handleSaveFailure(failure, token);
            } finally {
                // `saving` stays true until the failure is fully resolved, so no save overlaps it.
                if (token === this.selectToken) {
                    this.saving = false;
                }
            }
            return;
        }
        // The store use case already cleared the review UI's cached list (R350).
        try {
            if (token === this.selectToken) {
                this.applySaved(result.value);
                this.toasts.success(successTitle);
            }
        } finally {
            // Whatever throws above, the editor must never stay locked by a stuck `saving`.
            if (token === this.selectToken) {
                this.saving = false;
            }
        }
    }

    private beginSave(): number {
        this.saving = true;
        this.saveBanner = null;
        this.pending = null;
        return this.selectToken;
    }

    private applySaved(workflow: EditorWorkflow): void {
        this.draft.reset(workflow);
        const row = this.panel.selectedRow;
        if (row !== null) {
            this.panel.bindWorkflow(row.modelId, {
                id: workflow.id,
                name: workflow.name,
                stepCount: workflow.steps.length
            });
        }
        this.saving = false;
        this.saveBanner = null;
        this.pending = null;
        this.nameError = null;
        this.stepsError = null;
        this.stepErrors = [];
        this.referenceOptions.pruneToDraft();
    }

    private async handleSaveFailure(failure: SaveFailure, token: number): Promise<void> {
        if (failure.kind === "conflict") {
            this.pending = {
                vm: conflictDialog({
                    savedByName: failure.savedByName,
                    workflowName: this.draft.name
                }),
                action: { kind: "reload" }
            };
            return;
        }
        if (failure.kind === "notFound") {
            const row = this.panel.selectedRow;
            this.pending = {
                vm: deletedDialog({
                    workflowName: this.draft.name,
                    modelName: row === null ? "" : row.name
                }),
                action: { kind: "saveAsNew" }
            };
            return;
        }
        if (failure.kind === "transport") {
            this.saveBanner = { kind: "transport" };
            return;
        }
        if (failure.kind === "server") {
            this.saveBanner = toMessageBanner(failure.message);
            return;
        }
        await this.handleValidationFailure(failure, token);
    }

    private async handleValidationFailure(
        failure: ValidationFailure,
        token: number
    ): Promise<void> {
        const stepId = failure.stepId;
        if (stepId !== null && this.draft.steps.some(step => step.id === stepId)) {
            this.applyServerStepError(stepId, failure);
            this.toasts.error("Could not save. Check the highlighted step.");
            return;
        }
        if (failure.workflowId !== null) {
            const banner = await this.resolveDuplicateBanner(failure, token);
            if (token === this.selectToken) {
                this.saveBanner = banner;
            }
            return;
        }
        if (failure.field === "name") {
            this.nameError = failure.message;
        }
        if (failure.field === "steps") {
            this.stepsError = failure.message;
        }
        this.saveBanner = toMessageBanner(failure.message);
    }

    private async resolveDuplicateBanner(
        failure: ValidationFailure,
        token: number
    ): Promise<SaveBannerState> {
        const params = this.params;
        const row = this.panel.selectedRow;
        const workflowId = failure.workflowId;
        if (params === null || row === null || workflowId === null) {
            return toMessageBanner(failure.message);
        }
        const other = await this.getWorkflowUseCase.execute({
            app: params.app.appKind,
            id: workflowId
        });
        // Without the other workflow, fall back to the name the model row already carries.
        let name: string | null = row.workflow === null ? null : row.workflow.name;
        if (other.isOk()) {
            name = other.value.name;
        }
        if (name === null || token !== this.selectToken) {
            return toMessageBanner(failure.message);
        }
        const message = duplicateBannerMessage({
            appKind: params.app.appKind,
            modelName: row.name,
            workflowName: name
        });
        return { kind: "duplicate", message, workflowId, workflowName: name };
    }

    private applyClientErrors(errors: WorkflowDraftErrors): void {
        this.nameError = errors.name;
        this.stepsError = errors.steps;
        this.stepErrors = errors.stepErrors;
        if (errors.stepErrors.length > 0) {
            this.requestScroll(errors.stepErrors[0].stepId);
        }
    }

    private applyServerStepError(stepId: string, failure: ValidationFailure): void {
        this.nameError = null;
        this.stepsError = null;
        const step = this.draft.steps.find(item => item.id === stepId) ?? null;
        const errors = getRuleErrorsFromSave(failure, step);
        this.stepErrors = [{ stepId, errors }];
        this.requestScroll(stepId);
    }

    private requestScroll(stepId: string): void {
        const nonce = this.scrollRequest === null ? 1 : this.scrollRequest.nonce + 1;
        this.scrollRequest = { stepId, nonce };
    }

    private async loadWorkflowInto(id: string, toastTitle: string | null): Promise<void> {
        const params = this.params;
        if (params === null) {
            return;
        }
        this.dialogBusy = true;
        const token = this.selectToken;
        const result = await this.getWorkflowUseCase.execute({ app: params.app.appKind, id });
        if (token !== this.selectToken) {
            return;
        }
        if (result.isFail()) {
            // The dialog stays open so the admin can try again or keep editing.
            this.dialogBusy = false;
            this.toasts.error("Could not load the workflow.");
            return;
        }
        this.applyReloaded(result.value);
        if (toastTitle !== null) {
            this.toasts.success(toastTitle);
        }
        await this.referenceOptions.resolveOpenWorkflow();
    }

    private applyReloaded(workflow: EditorWorkflow): void {
        this.draft.reset(workflow);
        this.detail = "workflow";
        const row = this.panel.selectedRow;
        if (row !== null) {
            this.panel.bindWorkflow(row.modelId, {
                id: workflow.id,
                name: workflow.name,
                stepCount: workflow.steps.length
            });
        }
        this.clearEditingState();
    }

    private applyDiscardedDraft(): void {
        const row = this.panel.selectedRow;
        this.draft.reset(null);
        if (row !== null) {
            this.panel.bindWorkflow(row.modelId, null);
        }
        this.detail = "empty";
        this.clearEditingState();
    }

    // A reload replaces the steps and a discard closes the draft, so the drawer closes too; a
    // successful save keeps the same step ids and leaves it open (R284).
    private clearEditingState(): void {
        this.pending = null;
        this.dialogBusy = false;
        this.saving = false;
        this.saveBanner = null;
        this.nameError = null;
        this.stepsError = null;
        this.stepErrors = [];
        this.scrollRequest = null;
        this.typePickerIndex = null;
        this.openStepId = null;
    }

    private async deleteCurrent(): Promise<void> {
        const params = this.params;
        if (params === null) {
            return;
        }
        this.dialogBusy = true;
        const token = this.selectToken;
        const result = await this.deleteWorkflowUseCase.execute({
            app: params.app.appKind,
            id: this.draft.id
        });
        if (token !== this.selectToken) {
            return;
        }
        if (result.isFail()) {
            this.handleDeleteFailure(result.error);
            return;
        }
        this.applyDiscardedDraft();
        this.toasts.success("Workflow deleted");
    }

    private handleDeleteFailure(error: DeleteWorkflowUseCase.Error): void {
        const params = this.params;
        this.dialogBusy = false;
        if (error.is(WorkflowErrorCode.NotFound)) {
            // Already gone: the same outcome as a delete; the delete use case cleared the cache (R350).
            this.applyDiscardedDraft();
            this.toasts.success("Workflow deleted");
            return;
        }
        if (error.is(WorkflowErrorCode.HasActiveReviews) && params !== null) {
            this.showBlockedDelete(error.data, params);
            return;
        }
        this.pending = null;
        if (error.is(DomainError.DEFAULT_CODE)) {
            this.toasts.error("The server did not respond, so nothing was changed. Try again.");
            return;
        }
        this.toasts.error(error.message);
    }

    // The API's data is read defensively: it may come from any server version.
    private showBlockedDelete(data: unknown, params: WorkflowEditorInitParams): void {
        const blocked = readBlockedDeleteData(data);
        const permissions = getWorkflowsPermissionSet(this.identityContext.getIdentity());
        const reviews: DialogReviewVm[] = blocked.reviews.slice(0, 5).map(review => {
            return {
                reviewId: review.reviewId,
                title: review.title,
                position: `Step ${review.stepPosition} of ${review.stepCount} · ${review.stepName}`,
                url: params.app.contentAdapter.getContentUrl({
                    namespace: review.model,
                    targetId: review.targetId,
                    targetRevisionId: review.targetRevisionId,
                    contentTypeId: null
                })
            };
        });
        this.pending = {
            vm: blockedDeleteDialog({
                workflowName: this.draft.name,
                count: blocked.count,
                reviews,
                canReassign: permissions.reassign
            }),
            action: { kind: "close" }
        };
    }
}

export const WorkflowEditorPresenter = Abstraction.createImplementation({
    implementation: WorkflowEditorPresenterImpl,
    dependencies: [
        ModelPanelPresenter,
        EditorOptionsPresenter,
        ReferenceOptionsPresenter,
        GetWorkflowUseCase,
        StoreWorkflowUseCase,
        DeleteWorkflowUseCase,
        InspectRoutingUseCase,
        IdentityContext,
        WorkflowEditorToasts
    ]
});
