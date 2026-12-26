import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useRouter } from "@webiny/app";
import type { Route } from "@webiny/app";
import { ReviewBar } from "~/admin/review/presentation/targetReview/components/ReviewBar.js";
import { ReviewDetailsDrawer } from "~/admin/review/presentation/reviewDetails/components/ReviewDetailsDrawer.js";
import type { IEditorReviewSession } from "../abstractions.js";
import { useReviewDetailsLinkParam } from "../useReviewDetailsLinkParam.js";
import type { ReviewBarLayout } from "~/admin/review/presentation/targetReview/components/ReviewBarLayout.js";
import type { ReviewFieldLabels } from "~/admin/review/presentation/reviewDetails/abstractions.js";

export interface EditorReviewBarProps {
    session: IEditorReviewSession;
    reviewsRoute: Route<any>;
    fieldLabels?: ReviewFieldLabels;
    contentTypeLabel?: string;
    layout?: ReviewBarLayout;
}

export const EditorReviewBar = createReactiveComponent(function EditorReviewBar(
    props: EditorReviewBarProps
) {
    const { session, reviewsRoute, fieldLabels, contentTypeLabel, layout } = props;
    const { getLink } = useRouter();
    const [detailsReviewId, setDetailsReviewId] = useState<string | null>(null);
    const linkParam = useReviewDetailsLinkParam();
    const linkHandled = useRef(false);
    const { vm } = session.presenter;
    const reviewsUrl = getLink(reviewsRoute);
    const requestReviewsUrl = getLink(reviewsRoute, { scope: "myRequests" });
    const namespace = vm.namespace;

    useEffect(() => {
        if (linkHandled.current || linkParam.reviewId === null || namespace === "") {
            return;
        }
        linkHandled.current = true;
        setDetailsReviewId(linkParam.reviewId);
    }, [linkParam.reviewId, namespace]);

    const closeDetails = () => {
        setDetailsReviewId(null);
        linkParam.clear();
    };

    return (
        <>
            <ReviewBar
                presenter={session.presenter}
                reviewsUrl={reviewsUrl}
                requestReviewsUrl={requestReviewsUrl}
                layout={layout}
                onOpenDetails={() => setDetailsReviewId(vm.reviewId)}
            />
            {detailsReviewId !== null && (
                <ReviewDetailsDrawer
                    reviewId={detailsReviewId}
                    reviewsUrl={reviewsUrl}
                    onClose={closeDetails}
                    onChanged={() => session.presenter.refresh()}
                    fieldLabels={fieldLabels}
                    contentTypeLabel={contentTypeLabel}
                />
            )}
        </>
    );
});
