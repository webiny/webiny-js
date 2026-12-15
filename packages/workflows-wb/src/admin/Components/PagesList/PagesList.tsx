import React from "react";
import { PageListConfig } from "@webiny/app-website-builder";
import { WbContentReviewsSidebarItem } from "~/admin/Components/ContentReviews/WbContentReviewsSidebarItem.js";
import { PageListReviewGatedActions } from "./PageListReviewGatedActions.js";
import { PageListReviewMoveAction } from "./PageListReviewMoveAction.js";
import { PageListReviewBulkPublishAction } from "./PageListReviewBulkPublishAction.js";

export const PagesList = () => {
    return (
        <PageListConfig>
            <WbContentReviewsSidebarItem />
            <PageListReviewGatedActions />
            <PageListReviewMoveAction />
            <PageListReviewBulkPublishAction />
        </PageListConfig>
    );
};
