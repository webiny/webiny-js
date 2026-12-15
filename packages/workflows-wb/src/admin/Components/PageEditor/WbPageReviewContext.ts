import { WbPageStatus } from "@webiny/app-website-builder/constants.js";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";
import type { TargetReviewPresenter } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewContext } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { ISelectedPage } from "./pageEditorDocument.js";

export type PageReadOnlyReasonVm = Pick<TargetReviewPresenter.ViewModel, "status" | "reviewKind">;

export interface IPageReviewEditorOptions {
    isReadOnly?: boolean;
}

export interface IPageReviewEditor {
    getEditorOptions(): IPageReviewEditorOptions;
}

export class WbPageReviewContext {
    private static readonly NOT_LOADED = "Read-only until the review status loads.";

    private static readonly PUBLISHED =
        "Read-only. The Website Builder only edits draft revisions. Create a new revision to make changes.";

    /*
     * The canvas note of the Website Builder design frames (QBZ-23), switched on `vm.status` and
     * `vm.reviewKind` (R240), never on label text.
     */
    static readOnlyReason(vm: PageReadOnlyReasonVm, pageStatus: WbStatus): string | null {
        if (vm.status === "loading" || vm.status === "failed") {
            return WbPageReviewContext.NOT_LOADED;
        }

        if (vm.status === "noWorkflow") {
            return null;
        }

        if (pageStatus === WbPageStatus.Published) {
            return WbPageReviewContext.PUBLISHED;
        }

        if (vm.status === "active") {
            // The strip's lock line is the read-only reason in every review state.
            return null;
        }

        if (pageStatus !== WbPageStatus.Draft) {
            return WbPageReviewContext.PUBLISHED;
        }

        return null;
    }

    /*
     * The review context of the open page: what the review bar needs to know about it. A review can
     * be requested only by a user who can edit the page, on an editable page. Pure.
     */
    static of(
        editor: IPageReviewEditor,
        page: ISelectedPage,
        canEdit: boolean
    ): TargetReviewContext {
        const options = editor.getEditorOptions();

        return {
            canRequest: canEdit && options.isReadOnly !== true,
            isPublished: page.status === WbPageStatus.Published,
            isUnpublished: page.status === WbPageStatus.Unpublished
        };
    }
}
