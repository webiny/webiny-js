import type { IEditorReviewSession } from "./abstractions.js";
import type { TargetReviewPresenter } from "~/admin/review/presentation/targetReview/abstractions.js";

export class EditorReviewSession implements IEditorReviewSession {
    constructor(public readonly presenter: TargetReviewPresenter.Interface) {}
}
