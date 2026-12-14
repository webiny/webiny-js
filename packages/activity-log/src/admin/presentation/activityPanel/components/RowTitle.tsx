import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";

interface RowTitleProps {
    row: ActivityPanelPresenter.Row;
}

/**
 * "Ada Lovelace edited 3 fields": who, then what, as one line of prose that wraps as a sentence.
 *
 * The actor's badge ("API") stays because the sentence never says it. The action badge does not:
 * "Created" beside "created this entry" said the same thing twice.
 */
export const RowTitle = ({ row }: RowTitleProps) => {
    let badge: React.ReactNode = null;

    if (row.actor.badge) {
        badge = (
            <>
                {" "}
                <Tag
                    className={"align-middle"}
                    variant={"neutral-light"}
                    content={row.actor.badge}
                />
            </>
        );
    }

    return (
        <span className={"text-md font-normal"}>
            <span className={"font-semibold"}>{row.actor.name}</span>
            {badge} <span className={"text-neutral-muted"}>{row.sentence}</span>
        </span>
    );
};
