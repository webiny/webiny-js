import React from "react";
import { Text } from "@webiny/admin-ui";
import { TimeAgo } from "@webiny/admin-ui";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";

export interface MenuModifiedCellProps {
    row: MenuListRow;
}

/** "<name> · <time>", or "Sync · <time>" after a system write. */
export const MenuModifiedCell = ({ row }: MenuModifiedCellProps) => {
    const { bySync, name, savedOn } = row.modified;
    const who = bySync ? "Sync" : name;
    return (
        <Text className={row.context ? "text-neutral-strong" : undefined}>
            {who ? `${who} · ` : null}
            <TimeAgo datetime={savedOn} />
        </Text>
    );
};
