import React from "react";
import { AdminConfig } from "@webiny/app-admin";
import type { Route } from "@webiny/app/features/router/Route.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { IReviewContentTypesSource } from "~/admin/review/presentation/reviewList/IReviewContentTypesSource.js";
import type { IReviewRowProvider } from "~/admin/review/presentation/reviewList/abstractions.js";
import { ReviewContentReviewsPage } from "./ReviewContentReviewsPage.js";

export interface ReviewContentReviewsRouteProps {
    route: Route<any>;
    app: WorkflowAppKind;
    rowProvider: IReviewRowProvider;
    showContentType: boolean;
    contentTypes: IReviewContentTypesSource;
    breadcrumbName: string;
}

export const ReviewContentReviewsRoute = (props: ReviewContentReviewsRouteProps) => {
    return (
        <AdminConfig>
            <AdminConfig.Route
                route={props.route}
                element={<ReviewContentReviewsPage {...props} />}
            />
        </AdminConfig>
    );
};
