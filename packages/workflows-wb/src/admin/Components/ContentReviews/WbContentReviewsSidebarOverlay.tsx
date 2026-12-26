import React from "react";
import { useFeature } from "@webiny/app";
import { ReactComponent as ContentReviewsIcon } from "@webiny/icons/flowchart.svg";
import { ReviewContentReviewsOverlaySidebarItem } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsOverlaySidebarItem.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbReviewFeature } from "~/admin/features/gateway/feature.js";

const NAMESPACES = [WB_PAGE_NAMESPACE];

export const ContentReviewsSidebarOverlay = () => {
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
