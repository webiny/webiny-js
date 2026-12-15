import type { TargetReviewPresenter } from "~/admin/review/presentation/targetReview/abstractions.js";

export interface IEditorReviewSession {
    readonly presenter: TargetReviewPresenter.Interface;
}
