import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { StepTypeIconName } from "~/admin/domain/workflow/StepType.js";
import type { ReviewerPickerPresenter } from "../reviewerPicker/abstractions.js";

export interface RequestReviewInitParams {
    target: ReviewTarget;
    reviewsUrl: string | null;
    // Called once after a conflict, so the host can refresh what it shows.
    onConflict?: () => void;
    onDone: () => void;
    onClose: () => void;
}

export type RequestReviewMode = "automatic" | "pick";

export interface RequestReviewStepVm {
    stepId: string;
    index: number;
    title: string;
    color: string;
    typeLabel: string;
    typeIcon: StepTypeIconName;
    labelTag: string;
    // Who gets a people step without a manual pick; null when no line is shown.
    assignmentNote: string | null;
    description: string | null;
    allowManualPick: boolean;
    mode: RequestReviewMode;
    hasPicker: boolean;
    noCandidates: boolean;
    // The note shown when `noCandidates`; names the step's teams when the workflow lists them.
    noCandidatesNote: string;
}

export interface RequestReviewConflictVm {
    title: string;
    message: string;
}

// Render-ready (R234): the pickers are reached through `getPickerPresenter`, not the view model.
export interface IRequestReviewViewModel {
    status: "loadingSteps" | "stepsFailed" | "ready" | "submitting";
    steps: RequestReviewStepVm[];
    dialogError: string | null;
    conflict: RequestReviewConflictVm | null;
    canSubmit: boolean;
}

export interface IRequestReviewPresenter {
    readonly vm: IRequestReviewViewModel;
    init(params: RequestReviewInitParams): Promise<void>;
    setMode(stepId: string, mode: RequestReviewMode): void;
    getPickerPresenter(stepId: string): ReviewerPickerPresenter.Interface | null;
    retrySteps(): Promise<void>;
    submit(): Promise<void>;
    dismiss(): void;
    dispose(): void;
}

export const RequestReviewPresenter = createAbstraction<IRequestReviewPresenter>(
    "Workflows/RequestReviewPresenter"
);

export namespace RequestReviewPresenter {
    export type Interface = IRequestReviewPresenter;
    export type ViewModel = IRequestReviewViewModel;
}
