import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { SystemWorkflowValue } from "~/admin/review/domain/types.js";
import type { IReviewUnsavedChanges } from "~/admin/review/content/IReviewUnsavedChanges.js";
import type { IReviewContentReloader } from "~/admin/review/content/IReviewContentReloader.js";

export type TargetReviewStatus = "loading" | "failed" | "noWorkflow" | "none" | "active";

export type TargetReviewFailureKind = "noAccess" | "error";

export type TargetReviewKind = "none" | "inProgress" | "approved" | "rejected" | "overridden";

export type TargetReviewActionKind =
    | "request"
    | "start"
    | "takeOver"
    | "reassign"
    | "approve"
    | "reject"
    | "cancel"
    | "restart";

export type TargetReviewActionIcon =
    | "send"
    | "play_arrow"
    | "check"
    | "close"
    | "front_hand"
    | "swap_horiz"
    | "block"
    | "refresh";

export type TargetReviewEmphasis = "ghost" | "tertiary" | "secondary" | "primary";

export type TargetReviewTagVariant =
    | "accent-light"
    | "success-light"
    | "destructive"
    | "destructive-light"
    | "neutral-light"
    | "warning"
    | "warning-light"
    | "neutral-base-outline";

export type TargetReviewTile =
    | "rule"
    | "rate_review"
    | "progress_activity"
    | "hourglass_empty"
    | "sync_problem"
    | "check_circle"
    | "cancel";

export type TargetReviewTagIcon =
    | "progress_activity"
    | "sync_problem"
    | "hourglass_empty"
    | "rate_review";

export interface TargetReviewTag {
    label: string;
    variant: TargetReviewTagVariant;
    icon?: TargetReviewTagIcon;
}

export interface TargetReviewActionVm {
    kind: TargetReviewActionKind;
    label: string;
    icon: TargetReviewActionIcon;
    stepId: string | null;
    emphasis: TargetReviewEmphasis;
    disabledReason: string | null;
}

export interface TargetReviewProgressVm {
    approved: number;
    total: number;
}

export type ReviewContentNoticeIcon = "bolt" | "auto_awesome";

export interface ReviewContentNoticeVm {
    text: string;
    icon: ReviewContentNoticeIcon;
}

export interface TargetReviewOpenAction {
    kind: TargetReviewActionKind;
    stepId: string | null;
    reviewId: string | null;
}

export interface ITargetReviewViewModel {
    status: TargetReviewStatus;
    failureKind: TargetReviewFailureKind | null;
    reviewKind: TargetReviewKind;
    namespace: string;
    targetRevisionId: string;
    message: string;
    lockText: string | null;
    tile: TargetReviewTile;
    stateTag: TargetReviewTag | null;
    stepStateTag: TargetReviewTag | null;
    stepStateTooltip: string | null;
    stepMeta: string | null;
    stepColor: string | null;
    ownerName: string | null;
    progress: TargetReviewProgressVm | null;
    actions: TargetReviewActionVm[];
    allowsEditing: boolean;
    allowsPublishing: boolean;
    isForcePublish: boolean;
    allowsScheduling: boolean;
    publishDisabledReason: string | null;
    moveDisabledReason: string | null;
    reviewId: string | null;
    openAction: TargetReviewOpenAction | null;
    busy: boolean;
    contentNotice: ReviewContentNoticeVm | null;
}

export interface TargetReviewContext {
    canRequest: boolean;
    isPublished: boolean;
    isUnpublished: boolean;
}

export interface TargetReviewInitParams extends TargetReviewContext {
    target: ReviewTarget;
    contentReloader: IReviewContentReloader | null;
    unsavedChanges: IReviewUnsavedChanges | null;
    storedWorkflow?: SystemWorkflowValue | null;
}

export interface ITargetReviewPresenter {
    readonly vm: ITargetReviewViewModel;
    init(params: TargetReviewInitParams): Promise<void>;
    setContext(context: TargetReviewContext): void;
    refresh(): Promise<void>;
    actionDone(): Promise<void>;
    openAction(kind: TargetReviewActionKind, stepId: string | null): void;
    closeAction(): void;
    dispose(): void;
}

export const TargetReviewPresenter = createAbstraction<ITargetReviewPresenter>(
    "Workflows/TargetReviewPresenter"
);

export namespace TargetReviewPresenter {
    export type Interface = ITargetReviewPresenter;
    export type ViewModel = ITargetReviewViewModel;
}
