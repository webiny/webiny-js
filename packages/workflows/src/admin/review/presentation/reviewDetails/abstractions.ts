import { createAbstraction } from "@webiny/feature/admin";
import type { TargetReviewActionKind } from "../targetReview/abstractions.js";
import type { TargetReviewActionVm } from "../targetReview/abstractions.js";
import type { TargetReviewOpenAction } from "../targetReview/abstractions.js";
import type { TargetReviewTag } from "../targetReview/abstractions.js";
import type { TargetReviewTagVariant } from "../targetReview/abstractions.js";
import type { AttemptOutcomeTone } from "./AttemptOutcomeTone.js";
import type { StepState } from "~/shared/review/StepState.js";

export type ReviewFieldLabels = Record<string, string>;

export interface ReviewDetailsInitParams {
    reviewId: string;
    reviewsUrl: string | null;
    onClose: () => void;
    onChanged?: () => void;
    fieldLabels?: ReviewFieldLabels;
    contentTypeLabel?: string | null;
    contentUrl?: string | null;
}

export interface ReviewDetailsHeaderVm {
    title: string;
    stateTag: TargetReviewTag | null;
    contentLabel: string;
    contentUrl: string | null;
    requesterLine: string;
    requestedLine: string;
    requestedTitle: string;
}

export interface ReviewDetailsSkippedVm {
    id: string;
    name: string;
    reason: string;
}

export interface ReviewAttemptVm {
    number: number;
    numberText: string;
    span: string;
    outcome: string;
    outcomeTone: AttemptOutcomeTone;
    reason: string | null;
    taskId: string | null;
    showTaskLink: boolean;
}

export interface ReviewAiIssueVm {
    severityLabel: string;
    severityVariant: TargetReviewTagVariant;
    field: string;
    message: string;
    suggestion: string;
}

export interface ReviewDetailsStepVm {
    stepId: string;
    expanded: boolean;
    title: string;
    color: string;
    typeLabel: string;
    state: StepState;
    stateLabel: string;
    stateVariant: TargetReviewTagVariant;
    ownerLine: string | null;
    whyOwner: string | null;
    times: string | null;
    timesTitle: string | null;
    comment: string | null;
    skipped: ReviewDetailsSkippedVm[] | null;
    running: boolean;
    cancelled: boolean;
    failedReason: string | null;
    attempts: ReviewAttemptVm[];
    issues: ReviewAiIssueVm[];
}

export interface ReviewStepRunPanelRowVm {
    label: string;
    value: string;
}

export interface ReviewStepRunPanelVm {
    open: boolean;
    loading: boolean;
    error: string | null;
    gone: boolean;
    rows: ReviewStepRunPanelRowVm[];
}

export type ReviewDetailsStatus = "loading" | "failed" | "loaded";

export interface IReviewDetailsViewModel {
    status: ReviewDetailsStatus;
    header: ReviewDetailsHeaderVm | null;
    steps: ReviewDetailsStepVm[];
    cancelledText: string | null;
    overriddenText: string | null;
    actions: TargetReviewActionVm[];
    error: string | null;
    openAction: TargetReviewOpenAction | null;
    reviewId: string | null;
    stepRun: ReviewStepRunPanelVm;
}

export interface IReviewDetailsPresenter {
    readonly vm: IReviewDetailsViewModel;
    init(params: ReviewDetailsInitParams): Promise<void>;
    refresh(): Promise<void>;
    openAction(kind: TargetReviewActionKind, stepId: string | null): void;
    closeAction(): void;
    openStepRun(stepId: string, taskId: string): Promise<void>;
    closeStepRun(): void;
    actionDone(): Promise<void>;
    dispose(): void;
}

export const ReviewDetailsPresenter = createAbstraction<IReviewDetailsPresenter>(
    "Workflows/ReviewDetailsPresenter"
);

export namespace ReviewDetailsPresenter {
    export type Interface = IReviewDetailsPresenter;
    export type ViewModel = IReviewDetailsViewModel;
}
