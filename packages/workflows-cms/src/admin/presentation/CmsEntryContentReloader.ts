import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/abstractions.js";
import type { IReviewContentReloader } from "@webiny/workflows/admin/review/content/IReviewContentReloader.js";

export class CmsEntryContentReloader implements IReviewContentReloader {
    constructor(
        private readonly form: ContentEntryFormPresenter.Interface,
        private readonly revisionId: string
    ) {}

    async reload(): Promise<boolean> {
        const before = this.form.vm.entry;

        if (!before || before.id !== this.revisionId) {
            return false;
        }

        if (this.form.vm.isDirty) {
            return false;
        }

        await this.form.loadRevision(this.revisionId);

        const after = this.form.vm.entry;

        if (!after || after.id !== this.revisionId) {
            return false;
        }

        const sameSavedOn = after.revisionSavedOn === before.revisionSavedOn;
        const sameModifiedOn = after.revisionModifiedOn === before.revisionModifiedOn;

        return !sameSavedOn || !sameModifiedOn;
    }
}
