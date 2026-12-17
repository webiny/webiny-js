import React from "react";
import { useFeature } from "@webiny/app";
import type { IReviewContentTypesSource } from "@webiny/workflows/admin/review/presentation/reviewList/IReviewContentTypesSource.js";
import { ReviewContentReviewsMenu } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsMenu.js";
import { ReviewContentReviewsRoute } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsRoute.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbReviewFeature } from "~/admin/features/gateway/feature.js";
import { Routes } from "~/admin/routes.js";

const NAMESPACES = [WB_PAGE_NAMESPACE];

const CONTENT_TYPES: IReviewContentTypesSource = {
    vm: { loading: false, namespaces: NAMESPACES, options: [] },
    init: () => Promise.resolve()
};

export const WbContentReviews = () => {
    const { rowProvider } = useFeature(WbReviewFeature);

    return (
        <>
            <ReviewContentReviewsRoute
                route={Routes.Pages.WorkflowStateList}
                app="wb"
                rowProvider={rowProvider}
                showContentType={false}
                contentTypes={CONTENT_TYPES}
                breadcrumbName="wb.content-reviews"
            />
            <ReviewContentReviewsMenu
                name="workflows.wb.contentReviews"
                route={Routes.Pages.WorkflowStateList}
                parent="wb"
            />
        </>
    );
};
