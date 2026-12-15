import { EditorReviewSession } from "@webiny/workflows/admin/review/editor/EditorReviewSession.js";
import { TargetReviewPresenter } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import { CmsEntryReview as Abstraction } from "./abstractions.js";

class CmsEntryReviewSessionImpl extends EditorReviewSession implements Abstraction.Interface {}

export const CmsEntryReview = Abstraction.createImplementation({
    implementation: CmsEntryReviewSessionImpl,
    dependencies: [TargetReviewPresenter]
});
