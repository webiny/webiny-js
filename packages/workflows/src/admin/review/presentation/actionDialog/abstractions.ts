import { createAbstraction } from "@webiny/feature/admin";
import type { ReviewActionRequest } from "./ReviewActionRequest.js";
import type { ActionDialogConfirmVariant } from "./ActionDialogConfirmVariant.js";
import type { TargetReviewActionIcon } from "../targetReview/abstractions.js";

export interface ReviewActionDialogInitParams {
    request: ReviewActionRequest;
    reviewsUrl: string | null;
    listRefreshed?: boolean;
    onConflict?: () => void;
    onDone: () => void;
    onClose: () => void;
}

export interface ReviewActionConflictVm {
    title: string;
    message: string;
}

export interface IReviewActionDialogViewModel {
    status: "loading" | "ready" | "failed";
    title: string;
    description: string | null;
    body: string;
    showComment: boolean;
    commentLabel: string;
    commentDescription: string | null;
    commentRequired: boolean;
    commentPlaceholder: string;
    commentNote: string | null;
    comment: string;
    commentCounter: string | null;
    commentError: string | null;
    showNotify: boolean;
    notify: boolean;
    notifyLabel: string | null;
    confirmLabel: string;
    confirmVariant: ActionDialogConfirmVariant;
    confirmIcon: TargetReviewActionIcon | null;
    cancelLabel: string;
    canSubmit: boolean;
    submitting: boolean;
    fieldError: string | null;
    dialogError: string | null;
    conflict: ReviewActionConflictVm | null;
}

export interface IReviewActionDialogPresenter {
    readonly vm: IReviewActionDialogViewModel;
    init(params: ReviewActionDialogInitParams): Promise<void>;
    setComment(comment: string): void;
    setNotify(notify: boolean): void;
    submit(): Promise<void>;
    dismiss(): void;
    dispose(): void;
}

export const ReviewActionDialogPresenter = createAbstraction<IReviewActionDialogPresenter>(
    "Workflows/ReviewActionDialogPresenter"
);

export namespace ReviewActionDialogPresenter {
    export type Interface = IReviewActionDialogPresenter;
    export type ViewModel = IReviewActionDialogViewModel;
}
