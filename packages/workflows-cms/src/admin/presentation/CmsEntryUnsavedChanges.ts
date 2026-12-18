import { computed } from "mobx";
import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import type { IReviewUnsavedChanges } from "@webiny/workflows/admin/review/content/IReviewUnsavedChanges.js";

export class CmsEntryUnsavedChanges implements IReviewUnsavedChanges {
    constructor(private readonly form: ContentEntryFormPresenter.Interface) {}

    private readonly dirty = computed(() => this.form.vm.isDirty);

    getRequestBlockReason(): string | null {
        if (this.dirty.get()) {
            return "Save your changes before requesting a review.";
        }
        return null;
    }
}
