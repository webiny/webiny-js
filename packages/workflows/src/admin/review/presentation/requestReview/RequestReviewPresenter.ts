import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { ReviewToasts } from "~/admin/review/toasts/abstractions.js";
import { GetBoundWorkflowUseCase } from "~/admin/review/useCases/getBoundWorkflow/abstractions.js";
import { ListStepCandidatesUseCase } from "~/admin/review/useCases/listStepCandidates/abstractions.js";
import { RequestReviewUseCase } from "~/admin/review/useCases/requestReview/abstractions.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";
import { ReviewerPickerFactory } from "../reviewerPicker/ReviewerPickerFactory.js";
import { classifyReviewActionError } from "../actionDialog/classifyReviewActionError.js";
import { getActionErrorMessage } from "../actionDialog/getActionErrorMessage.js";
import { RequestReviewPresenter as Abstraction } from "./abstractions.js";
import type { RequestReviewConflictVm } from "./abstractions.js";
import type { RequestReviewInitParams } from "./abstractions.js";
import type { RequestReviewMode } from "./abstractions.js";
import type { RequestReviewStepVm } from "./abstractions.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import type { ReviewerPickerPresenter } from "../reviewerPicker/abstractions.js";
import { getNobodyEligibleNote } from "./getNobodyEligibleNote.js";
import { getAssignmentNote } from "./getAssignmentNote.js";

type Status = "loadingSteps" | "stepsFailed" | "ready" | "submitting";

const getLabelTag = (type: string, typeLabel: string, assignedAutomatically: boolean): string => {
    if (type === "ai" || type === "automation") {
        return typeLabel;
    }
    if (assignedAutomatically) {
        return "Assigned automatically";
    }
    return "Team pool";
};

class RequestReviewPresenterImpl implements Abstraction.Interface {
    private params: RequestReviewInitParams | null = null;
    private workflow: ReviewWorkflow | null = null;
    private pickers = new Map<string, ReviewerPickerPresenter.Interface>();
    private modes: Record<string, RequestReviewMode> = {};
    private status: Status = "loadingSteps";
    private dialogError: string | null = null;
    private conflict: RequestReviewConflictVm | null = null;
    private token = 0;

    constructor(
        private getBoundWorkflowUseCase: GetBoundWorkflowUseCase.Interface,
        private listStepCandidatesUseCase: ListStepCandidatesUseCase.Interface,
        private requestReviewUseCase: RequestReviewUseCase.Interface,
        private pickerFactory: ReviewerPickerFactory.Interface,
        private toasts: ReviewToasts.Interface
    ) {
        makeAutoObservable<
            RequestReviewPresenterImpl,
            | "getBoundWorkflowUseCase"
            | "listStepCandidatesUseCase"
            | "requestReviewUseCase"
            | "pickerFactory"
            | "toasts"
            | "token"
            | "params"
            | "workflow"
            | "pickers"
            | "modes"
        >(this, {
            getBoundWorkflowUseCase: false,
            listStepCandidatesUseCase: false,
            requestReviewUseCase: false,
            pickerFactory: false,
            toasts: false,
            token: false,
            params: observableRef,
            workflow: observableRef,
            pickers: observableRef,
            modes: observableRef
        });
    }

    get vm(): Abstraction.ViewModel {
        const workflow = this.workflow;
        const steps: RequestReviewStepVm[] = [];

        // The steps stay hidden until the candidates are loaded, so no input is taken early.
        const visible = this.status === "ready" || this.status === "submitting";
        if (workflow && visible) {
            workflow.steps.forEach((step, index) => {
                const picker = this.pickers.get(step.id);
                const stepType = StepType.withTitle(step.type, step.typeTitle);
                const typeLabel = stepType.label;
                const labelTag = getLabelTag(step.type, typeLabel, step.assignedAutomatically);
                const assignmentNote = getAssignmentNote(
                    step.type,
                    step.allowManualPick,
                    step.assignedAutomatically
                );
                const noCandidates =
                    picker !== undefined &&
                    !picker.vm.loading &&
                    picker.vm.error === null &&
                    picker.vm.eligibleCount === 0;
                steps.push({
                    stepId: step.id,
                    index: index + 1,
                    title: step.title,
                    color: step.color,
                    typeLabel,
                    typeIcon: stepType.iconName,
                    labelTag,
                    assignmentNote,
                    description: step.description,
                    allowManualPick: step.allowManualPick,
                    mode: this.modes[step.id] ?? "automatic",
                    hasPicker: picker !== undefined,
                    noCandidates,
                    noCandidatesNote: getNobodyEligibleNote(step.candidateTeamNames)
                });
            });
        }

        const pickMissing = steps.some(step => {
            if (step.mode !== "pick") {
                return false;
            }
            const picker = this.pickers.get(step.stepId);
            return picker === undefined || picker.vm.value === null;
        });

        return {
            status: this.status,
            steps,
            dialogError: this.dialogError,
            conflict: this.conflict,
            canSubmit: this.status === "ready" && this.conflict === null && !pickMissing
        };
    }

    async init(params: RequestReviewInitParams): Promise<void> {
        const token = this.begin(params);

        const result = await this.getBoundWorkflowUseCase.execute({
            namespace: params.target.namespace
        });
        if (token !== this.token) {
            return;
        }
        // No workflow binds the namespace anymore, or it has no steps: nothing to request.
        if (result.isFail() || result.value.steps.length === 0) {
            this.applyStepsFailed();
            return;
        }
        const workflow = result.value;

        const created = new Map<string, ReviewerPickerPresenter.Interface>();
        for (const step of workflow.steps) {
            if (step.allowManualPick) {
                const picker = this.pickerFactory.create();
                created.set(step.id, picker);
            }
        }
        const entries = Array.from(created.entries());
        const loads = entries.map(([stepId, picker]) => {
            return picker.init({
                // The picker's `load` rejects on failure: the picker shows its own load error.
                load: async () => {
                    const candidates = await this.listStepCandidatesUseCase.execute({
                        workflowId: workflow.id,
                        stepId,
                        target: params.target
                    });
                    if (candidates.isFail()) {
                        throw candidates.error;
                    }
                    return candidates.value;
                },
                currentOwnerId: null,
                selectedId: null
            });
        });
        await Promise.all(loads);
        if (token !== this.token) {
            return;
        }
        this.applyReady(workflow, created);
    }

    setMode(stepId: string, mode: RequestReviewMode): void {
        if (this.status !== "ready") {
            return;
        }
        const step = this.vm.steps.find(item => item.stepId === stepId);
        if (!step || !step.allowManualPick) {
            return;
        }
        if (mode === "pick" && step.noCandidates) {
            return;
        }
        this.modes = { ...this.modes, [stepId]: mode };
    }

    getPickerPresenter(stepId: string): ReviewerPickerPresenter.Interface | null {
        return this.pickers.get(stepId) ?? null;
    }

    async retrySteps(): Promise<void> {
        if (!this.params) {
            return;
        }
        await this.init(this.params);
    }

    async submit(): Promise<void> {
        const params = this.params;
        const workflow = this.workflow;
        if (!params || !workflow || !this.vm.canSubmit) {
            return;
        }

        const picks: RequestReviewUseCase.Params["picks"] = [];
        this.vm.steps.forEach(step => {
            const picker = this.pickers.get(step.stepId);
            const userId = picker ? picker.vm.value : null;
            if (step.mode === "pick" && userId !== null) {
                picks.push({ stepId: step.stepId, userId });
            }
        });
        const firstStepTitle = workflow.steps[0].title;
        const token = this.token;
        // R266: a TargetSync failure means the review was saved, only the content sync failed.
        let contentNotUpdated = false;

        this.startSubmit();

        const result = await this.requestReviewUseCase.execute({
            target: params.target,
            picks
        });
        if (result.isFail()) {
            if (token !== this.token) {
                return;
            }

            const error = result.error;
            const errorKind = classifyReviewActionError(error);

            if (errorKind === "targetSync") {
                contentNotUpdated = true;
            } else if (errorKind === "conflict") {
                this.applyConflict();
                if (params.onConflict) {
                    params.onConflict();
                }
                return;
            } else {
                this.applyDialogError(getActionErrorMessage(errorKind, error));
                return;
            }
        }

        if (token !== this.token) {
            return;
        }

        this.toasts.show({
            kind: "requested",
            stepTitle: firstStepTitle,
            personName: null,
            reviewsUrl: params.reviewsUrl,
            contentNotUpdated
        });
        this.finishSubmit();
        params.onDone();
    }

    dismiss(): void {
        // A dialog that is submitting stays open: closing it would lose the success path.
        if (this.params && this.status !== "submitting") {
            this.params.onClose();
        }
    }

    dispose(): void {
        this.token += 1;
        this.pickers.forEach(picker => picker.dispose());
        this.params = null;
        this.workflow = null;
        this.pickers = new Map();
        this.modes = {};
        this.status = "loadingSteps";
        this.dialogError = null;
        this.conflict = null;
    }

    private begin(params: RequestReviewInitParams): number {
        this.token += 1;
        this.pickers.forEach(picker => picker.dispose());
        this.params = params;
        this.workflow = null;
        this.pickers = new Map();
        this.modes = {};
        this.status = "loadingSteps";
        this.dialogError = null;
        this.conflict = null;
        return this.token;
    }

    private applyReady(
        workflow: ReviewWorkflow,
        pickers: Map<string, ReviewerPickerPresenter.Interface>
    ): void {
        this.workflow = workflow;
        this.pickers = pickers;
        this.status = "ready";
    }

    private applyStepsFailed(): void {
        this.status = "stepsFailed";
    }

    private startSubmit(): void {
        this.status = "submitting";
        this.dialogError = null;
    }

    private finishSubmit(): void {
        this.status = "ready";
    }

    private applyConflict(): void {
        this.status = "ready";
        this.conflict = {
            title: "Someone else acted first",
            message: "Someone else already requested a review for this revision."
        };
    }

    private applyDialogError(message: string): void {
        this.status = "ready";
        this.dialogError = message;
    }
}

export const RequestReviewPresenter = Abstraction.createImplementation({
    implementation: RequestReviewPresenterImpl,
    dependencies: [
        GetBoundWorkflowUseCase,
        ListStepCandidatesUseCase,
        RequestReviewUseCase,
        ReviewerPickerFactory,
        ReviewToasts
    ]
});
