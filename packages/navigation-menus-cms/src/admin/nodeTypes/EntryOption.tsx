import React from "react";
import { Text } from "@webiny/admin-ui";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { EntryStatus } from "./EntryStatus.js";

export const EntryOption = (entry: CmsEntryOption) => {
    return (
        <div className={"flex items-center gap-sm"}>
            <Text>{entry.title}</Text>
            <EntryStatus entry={entry} />
        </div>
    );
};
