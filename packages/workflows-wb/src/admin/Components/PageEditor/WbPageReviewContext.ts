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
            return null;
        }

        if (pageStatus !== WbPageStatus.Draft) {
            return WbPageReviewContext.PUBLISHED;
        }

        return null;
    }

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
