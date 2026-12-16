import React from "react";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { PublishGate } from "./PublishGate.js";

const EntryAction = ContentEntryListConfig.Browser.Entry.Action;

export const CmsReviewPublishEntryAction = EntryAction.createDecorator(Original => {
    return function CmsReviewPublishEntryActionDecorator(props) {
        if (props.name !== "status") {
            return <Original {...props} />;
        }

        return <Original {...props} element={<PublishGate>{props.element}</PublishGate>} />;
    };
});
