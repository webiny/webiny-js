import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ReviewContentReviewsMenu } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsMenu.js";
import { ReviewContentReviewsRoute } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsRoute.js";
import { CmsReviewFeature } from "~/admin/features/gateway/feature.js";
import { CmsContentReviewsPresenterFeature } from "~/admin/presentation/contentReviews/feature.js";
import { Routes } from "~/admin/routes.js";

export const CmsContentReviewsMount = createReactiveComponent(() => {
    const { presenter } = useFeature(CmsContentReviewsPresenterFeature);
    const { rowProvider } = useFeature(CmsReviewFeature);

    return (
        <>
            <ReviewContentReviewsRoute
                route={Routes.ContentEntries.ContentReviews}
                app="cms"
                rowProvider={rowProvider}
                showContentType={true}
                contentTypes={presenter}
                breadcrumbName="cms.content-reviews"
            />
            <ReviewContentReviewsMenu
                name="workflows.cms.contentReviews"
                route={Routes.ContentEntries.ContentReviews}
                parent="headlessCMS"
            />
        </>
    );
});
