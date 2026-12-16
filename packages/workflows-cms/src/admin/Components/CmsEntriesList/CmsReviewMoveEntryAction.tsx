import React from "react";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { MoveGate } from "~/admin/Components/CmsEntriesList/CmsReviewMoveGate.js";

const EntryAction = ContentEntryListConfig.Browser.Entry.Action;

export const CmsReviewMoveEntryAction = EntryAction.createDecorator(Original => {
    return function CmsReviewMoveEntryActionDecorator(props) {
        if (props.name !== "move") {
            return <Original {...props} />;
        }

        return <Original {...props} element={<MoveGate>{props.element}</MoveGate>} />;
    };
});
