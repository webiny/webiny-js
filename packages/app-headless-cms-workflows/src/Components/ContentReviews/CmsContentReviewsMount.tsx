import React, { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app";
import { ReviewContentReviewsMenu } from "@webiny/app-workflows/review/mounting/components/ReviewContentReviewsMenu.js";
import { ReviewContentReviewsRoute } from "@webiny/app-workflows/review/mounting/components/ReviewContentReviewsRoute.js";
import { CmsReviewFeature } from "~/features/gateway/feature.js";
import { CmsContentReviewsPresenterFeature } from "~/presentation/contentReviews/feature.js";
import { Routes } from "~/routes.js";

/*
 * Mounts the shared Content Reviews route and menu item for the `cms` app. Only the content type
 * list is CMS knowledge (D113, A80); the page reads it live from the presenter. The dashboard
 * widgets are shared by every app (D1): `CmsReviewWidgetSource` binds their CMS rows.
 *
 * Keep `createReactiveComponent`: it memoizes the AdminConfig registration of the route and menu.
 * A plain component re-registers them on every parent render, which notifies the config
 * listeners and re-renders the parent without end (React error #185).
 */
export const CmsContentReviewsMount = createReactiveComponent(() => {
    const { presenter } = useFeature(CmsContentReviewsPresenterFeature);
    const { rowProvider } = useFeature(CmsReviewFeature);

    useEffect(() => {
        void presenter.init();
        return () => {
            presenter.dispose();
        };
    }, [presenter]);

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
