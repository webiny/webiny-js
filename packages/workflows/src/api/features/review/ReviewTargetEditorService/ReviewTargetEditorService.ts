import { Result } from "@webiny/feature/api";
import { ReviewTargetEditorError } from "~/api/domain/review/errors.js";
import { ReviewTargetEditor } from "~/api/features/review/ReviewTargetEditor/abstractions.js";
import { ReviewTargetEditorService as ReviewTargetEditorServiceAbstraction } from "./abstractions.js";

class ReviewTargetEditorServiceImpl implements ReviewTargetEditorServiceAbstraction.Interface {
    public constructor(private editors: ReviewTargetEditor.Interface[]) {}

    public async read(params: ReviewTargetEditor.ReadParams) {
        // Several editors may match; the last registered wins.
        const editor = this.editors.findLast(item => item.canEdit(params.model));
        if (!editor) {
            return Result.fail(new ReviewTargetEditorError("This target cannot be edited."));
        }
        return editor.read(params);
    }

    public async update(params: ReviewTargetEditor.UpdateParams) {
        const editor = this.editors.findLast(item => item.canEdit(params.model));
        if (!editor) {
            return Result.fail(new ReviewTargetEditorError("This target cannot be edited."));
        }
        return editor.update(params);
    }
}

export const ReviewTargetEditorService = ReviewTargetEditorServiceAbstraction.createImplementation({
    implementation: ReviewTargetEditorServiceImpl,
    dependencies: [[ReviewTargetEditor, { multiple: true }]]
});
