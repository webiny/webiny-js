import React from "react";
import { PageListConfig } from "@webiny/app-website-builder";
import { ContentReviewsSidebarOverlay } from "~/admin/Components/ContentReviews/WbContentReviewsSidebarOverlay.js";

const { Browser } = PageListConfig;

export const WbContentReviewsSidebarItem = () => {
    return (
        <Browser.Sidebar.Footer
            name={"contentReviews"}
            element={<ContentReviewsSidebarOverlay />}
        />
    );
};
