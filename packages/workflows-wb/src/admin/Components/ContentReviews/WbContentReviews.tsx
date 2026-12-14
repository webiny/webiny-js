import React from "react";
import { useFeature } from "@webiny/app";
import type { IReviewContentTypesSource } from "@webiny/workflows/admin/review/presentation/reviewList/IReviewContentTypesSource.js";
import { ReviewContentReviewsMenu } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsMenu.js";
import { ReviewContentReviewsRoute } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsRoute.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbReviewFeature } from "~/admin/features/gateway/feature.js";
import { Routes } from "~/admin/routes.js";

const NAMESPACES = [WB_PAGE_NAMESPACE];

// Pages need nothing loaded: one fixed namespace, no content types and nothing to load.
const CONTENT_TYPES: IReviewContentTypesSource = {
    vm: { loading: false, namespaces: NAMESPACES, options: [] },
    init: () => Promise.resolve()
};

/*
 * Mounts the shared Content Reviews route and menu item for the `wb` app. Pages have no content
 * model: no Content model column and no filter (D113, B6). The dashboard widgets are shared by
 * every app (D1): `WbReviewWidgetSource` binds their page rows.
 */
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
