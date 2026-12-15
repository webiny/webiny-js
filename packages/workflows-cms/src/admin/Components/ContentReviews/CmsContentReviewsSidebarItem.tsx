import React from "react";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/admin/config/contentEntries/index.js";
import { ContentReviewsSidebarOverlay } from "~/admin/Components/ContentReviews/CmsContentReviewsSidebarOverlay.js";

const { Browser } = ContentEntryListConfig;

export const CmsContentReviewsSidebarItem = () => {
    return (
        <ContentEntryListConfig>
            <Browser.Sidebar.Footer
                name={"content-reviews"}
                element={<ContentReviewsSidebarOverlay />}
            />
        </ContentEntryListConfig>
    );
};
