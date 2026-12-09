import React from "react";
import { usePermission } from "@webiny/app-headless-cms/admin/hooks/usePermission.js";
import { CmsContentReviewsMount } from "./CmsContentReviewsMount.js";

/*
 * The Content Reviews route and menu need the content type list, which the API refuses to a user
 * who cannot read CMS models: such a user gets no route or menu, and no failed model list. The
 * dashboard widgets are mounted by `WorkflowsAdminApp` for everyone, not here.
 */
export const CmsContentReviews = () => {
    const { canAccessManageEndpoint, canReadContentModels } = usePermission();

    if (!canAccessManageEndpoint || !canReadContentModels) {
        return null;
    }

    return <CmsContentReviewsMount />;
};
