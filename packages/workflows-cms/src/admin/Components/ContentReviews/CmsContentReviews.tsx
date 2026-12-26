import React from "react";
import { usePermission } from "@webiny/app-headless-cms/admin/hooks/usePermission.js";
import { CmsContentReviewsMount } from "./CmsContentReviewsMount.js";

export const CmsContentReviews = () => {
    const { canAccessManageEndpoint, canReadContentModels } = usePermission();

    if (!canAccessManageEndpoint || !canReadContentModels) {
        return null;
    }

    return <CmsContentReviewsMount />;
};
