import React from "react";
import { Skeleton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";

/** A summary that hasn't arrived yet, holding the line it will take. */
export const PendingNote = () => (
    <div className={"flex items-center gap-xs"}>
        <Skeleton type={"text"} size={"xs"} className={"max-w-[170px]"} />
        <Text size={"sm"} className={"whitespace-nowrap text-neutral-strong"}>
            Summarising
        </Text>
    </div>
);
