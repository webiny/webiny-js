import React from "react";
import { List } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import type { ListPreviewRow } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewRowReason } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";

const REASON_TAG: Record<ListPreviewRowReason, string> = {
    noUrl: "No URL",
    unsafeUrl: "Unsafe URL"
};
const REASON_TOOLTIP: Record<ListPreviewRowReason, string> = {
    noUrl: "This item has no URL.",
    unsafeUrl: "This item's URL isn't safe to link to."
};

export interface ListPreviewRowItemProps {
    row: ListPreviewRow;
}

/** One row of the preview: its title and URL, or why it has no URL. */
export const ListPreviewRowItem = ({ row }: ListPreviewRowItemProps) => {
    if (row.url !== null) {
        return <List.Item title={row.title} description={row.url} />;
    }
    const reason = row.reason ?? "noUrl";
    return (
        <List.Item
            title={
                <span className={"flex items-center gap-sm"}>
                    {row.title}
                    <Tooltip
                        content={REASON_TOOLTIP[reason]}
                        trigger={<Tag content={REASON_TAG[reason]} variant={"destructive-light"} />}
                    />
                </span>
            }
        />
    );
};
