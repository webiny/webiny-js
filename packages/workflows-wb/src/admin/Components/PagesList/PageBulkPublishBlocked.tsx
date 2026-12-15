import React from "react";
import { useId } from "react";
import { BulkActionButton } from "@webiny/app-admin/components/BulkActions/index.js";
import { ReactComponent as PublishIcon } from "@webiny/icons/visibility.svg";

export interface PageBulkPublishBlockedProps {
    reason: string;
}

export const PageBulkPublishBlocked = ({ reason }: PageBulkPublishBlockedProps) => {
    const descriptionId = useId();

    return (
        <span aria-describedby={descriptionId}>
            <BulkActionButton
                text="Publish"
                tooltipContent={reason}
                icon={<PublishIcon />}
                disabled={true}
                onClick={() => {}}
                data-testid={"wb.page-list.bulk.publish.blocked"}
            />
            <span id={descriptionId} className={"sr-only"}>
                {reason}
            </span>
        </span>
    );
};
