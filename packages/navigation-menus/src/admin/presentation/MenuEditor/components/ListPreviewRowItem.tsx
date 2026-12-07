import React from "react";
import { List, Tag } from "@webiny/admin-ui";
import type { ListPreviewRow, ListPreviewRowReason } from "../ListPreview/abstractions.js";

const NO_URL_TAG = "URL could not be built";
const REASON_TEXT: Record<ListPreviewRowReason, string> = {
    noUrl: "No URL",
    unsafeUrl: "Unsafe URL"
};

export interface ListPreviewRowItemProps {
    row: ListPreviewRow;
}

/** One row of the preview: its title and URL, or why it has no URL. */
export const ListPreviewRowItem = ({ row }: ListPreviewRowItemProps) => {
    if (row.url !== null) {
        return <List.Item title={row.title} description={row.url} />;
    }
    return (
        <List.Item
            title={
                <span className={"flex items-center gap-sm"}>
                    {row.title}
                    <Tag content={NO_URL_TAG} variant={"destructive-light"} />
                </span>
            }
            description={REASON_TEXT[row.reason ?? "noUrl"]}
        />
    );
};
