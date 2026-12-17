import React from "react";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { BulkPublishGate } from "./BulkPublishGate.js";

const BulkAction = ContentEntryListConfig.Browser.BulkAction;

export const CmsReviewBulkPublishAction = BulkAction.createDecorator(Original => {
    return function CmsReviewBulkPublishActionDecorator(props) {
        if (props.name !== "publish") {
            return <Original {...props} />;
        }

        return <Original {...props} element={<BulkPublishGate>{props.element}</BulkPublishGate>} />;
    };
});
