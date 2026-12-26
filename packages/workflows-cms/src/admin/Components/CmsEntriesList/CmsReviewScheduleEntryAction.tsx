import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { useEntry } from "@webiny/app-headless-cms/admin/hooks/useEntry.js";
import { useRowPublishDisabledReason } from "./useRowPublishDisabledReason.js";

const EntryAction = ContentEntryListConfig.Browser.Entry.Action;

interface ScheduleGateProps {
    children?: React.ReactNode;
}

const ScheduleGate = createReactiveComponent((props: ScheduleGateProps) => {
    const { entry } = useEntry();
    const reason = useRowPublishDisabledReason();

    if (entry.meta.status === "published" || reason === null) {
        return <>{props.children}</>;
    }

    return null;
});

export const CmsReviewScheduleEntryAction = EntryAction.createDecorator(Original => {
    return function CmsReviewScheduleEntryActionDecorator(props) {
        if (props.name !== "schedule") {
            return <Original {...props} />;
        }

        return <Original {...props} element={<ScheduleGate>{props.element}</ScheduleGate>} />;
    };
});
