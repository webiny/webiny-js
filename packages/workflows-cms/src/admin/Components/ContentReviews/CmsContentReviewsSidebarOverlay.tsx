import React from "react";
import { ReactComponent as ContentReviewsIcon } from "@webiny/icons/flowchart.svg";
import { useFeature } from "@webiny/app";
import { IsModelPublishable } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { useModel } from "@webiny/app-headless-cms/admin/components/ModelProvider/index.js";
import { ReviewContentReviewsOverlaySidebarItem } from "@webiny/workflows/admin/review/mounting/components/ReviewContentReviewsOverlaySidebarItem.js";
import { CmsReviewFeature } from "~/admin/features/gateway/feature.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

export const ContentReviewsSidebarOverlay = () => {
    const { model } = useModel();
    const { rowProvider } = useFeature(CmsReviewFeature);
    const namespaces = [CmsNamespace.fromModelId(model.modelId).toString()];

    return (
        <IsModelPublishable>
            <ReviewContentReviewsOverlaySidebarItem
                app={"cms"}
                rowProvider={rowProvider}
                namespaces={namespaces}
                fixedContentTypeId={model.modelId}
                title={`Content Reviews - ${model.name}`}
                icon={<ContentReviewsIcon />}
            />
        </IsModelPublishable>
    );
};
