import { computed } from "mobx";
import type { Editor } from "@webiny/app-website-builder/editorSdk/Editor.js";
import type { IReviewUnsavedChanges } from "@webiny/workflows/admin/review/content/IReviewUnsavedChanges.js";
import type { IPageEditorDocument } from "~/admin/Components/PageEditor/pageEditorDocument.js";

export class WbPageUnsavedChanges implements IReviewUnsavedChanges {
    constructor(private readonly editor: Editor<IPageEditorDocument>) {}

    private readonly autoSaving = computed(
        () => this.editor.getEditorState().read().autoSaving === true
    );

    getRequestBlockReason(): string | null {
        if (this.autoSaving.get()) {
            return "Your changes are still saving. Try again in a moment.";
        }
        return null;
    }
}
