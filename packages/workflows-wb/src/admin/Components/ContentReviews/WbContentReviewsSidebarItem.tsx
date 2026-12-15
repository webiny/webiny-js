import React from "react";
import { useFeature } from "@webiny/app";
import { PageListConfig } from "@webiny/app-website-builder";
import { ReactComponent as ContentReviewsIcon } from "@webiny/icons/flowchart.svg";
import { ReviewContentReviewsOverlaySidebarItem } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsOverlaySidebarItem.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbReviewFeature } from "~/admin/features/gateway/feature.js";

const { Browser } = PageListConfig;

const NAMESPACES = [WB_PAGE_NAMESPACE];

const ContentReviewsSidebarOverlay = () => {
    const { rowProvider } = useFeature(WbReviewFeature);

    return (
        <ReviewContentReviewsOverlaySidebarItem
            app={"wb"}
            rowProvider={rowProvider}
            namespaces={NAMESPACES}
            title={"Content Reviews - Pages"}
            icon={<ContentReviewsIcon />}
        />
    );
};

export const WbContentReviewsSidebarItem = () => {
    return (
        <Browser.Sidebar.Footer
            name={"contentReviews"}
            element={<ContentReviewsSidebarOverlay />}
        />
    );
};
