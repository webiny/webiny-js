import React from "react";
import { TimeAgo } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";

interface RowTimeProps {
    row: ActivityPanelPresenter.Row;
}

/**
 * How long ago, with the exact time on hover, the way a comment is timestamped. A row covering
 * several saves gives the span on hover, because that is what it covers.
 */
export const RowTime = ({ row }: RowTimeProps) => {
    if (!row.timeIsValid) {
        return <span className={"text-sm text-neutral-muted"}>{row.timestamp}</span>;
    }

    return (
        <TimeAgo
            className={"text-sm whitespace-nowrap text-neutral-muted"}
            datetime={row.timestamp}
            title={row.exactTime}
        />
    );
};
