import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ReviewActionRequest } from "~/admin/review/presentation/actionDialog/ReviewActionRequest.js";
import { ReviewActionDialogs } from "~/admin/review/presentation/actionDialog/components/ReviewActionDialogs.js";
import { ReviewDetailsDrawer } from "~/admin/review/presentation/reviewDetails/components/ReviewDetailsDrawer.js";
import type { IReviewRowProvider } from "../abstractions.js";
import type { ReviewListPresenter } from "../abstractions.js";

export interface ReviewListDialogsProps {
    presenter: ReviewListPresenter.Interface;
    rowProvider: IReviewRowProvider;
}

export const ReviewListDialogs = createReactiveComponent((props: ReviewListDialogsProps) => {
    const { presenter, rowProvider } = props;
    const dialog = presenter.vm.dialog;
    if (!dialog) {
        return null;
    }

    const binding = rowProvider.getBinding(dialog.namespace);
    if (!binding) {
        return null;
    }

    if (dialog.kind === "details") {
        const row = presenter.vm.rows.find(item => item.reviewId === dialog.reviewId);
        return (
            <ReviewDetailsDrawer
                reviewId={dialog.reviewId}
                reviewsUrl={null}
                contentTypeLabel={row?.contentTypeLabel}
                contentUrl={row?.contentUrl}
                onChanged={() => presenter.refresh()}
                onClose={() => presenter.closeDialog()}
            />
        );
    }

    const request: ReviewActionRequest = {
        kind: dialog.kind,
        reviewId: dialog.reviewId,
        stepId: dialog.stepId,
        context: "list"
    };

    return (
        <ReviewActionDialogs
            request={request}
            reviewsUrl={null}
            listRefreshed={true}
            onConflict={() => presenter.refresh()}
            onDone={() => presenter.actionDone()}
            onClose={() => presenter.closeDialog()}
        />
    );
});
