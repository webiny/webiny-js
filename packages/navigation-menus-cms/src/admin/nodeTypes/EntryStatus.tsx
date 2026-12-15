import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";

export interface EntryStatusProps {
    entry: CmsEntryOption;
}

/** "Published" when the entry has a published revision, else "Draft". */
export const EntryStatus = ({ entry }: EntryStatusProps) => {
    if (entry.published) {
        return <Tag content={"Published"} variant={"success-light"} />;
    }
    return <Tag content={"Draft"} variant={"neutral-muted"} />;
};
