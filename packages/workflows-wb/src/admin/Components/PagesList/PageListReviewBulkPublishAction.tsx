import React from "react";
import { PageListConfig } from "@webiny/app-website-builder/presentation/pages/PageList/configs/index.js";
import { PageBulkPublishGate } from "./PageBulkPublishGate.js";

const { Browser } = PageListConfig;

export const PageListReviewBulkPublishAction = Browser.BulkAction.createDecorator(Original => {
    return function PageListReviewBulkPublishActionDecorator(props) {
        if (props.name !== "publishPages") {
            return <Original {...props} />;
        }

        return <Original {...props} element={<PageBulkPublishGate element={props.element} />} />;
    };
});
