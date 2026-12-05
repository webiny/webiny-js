import React from "react";
import { Tag } from "@webiny/admin-ui";
import type { MenuListRow } from "../abstractions.js";
import { STATUS_TAGS } from "../../statusTag.js";

export interface MenuStatusCellProps {
    row: MenuListRow;
}

/** The status as a word; none on a root kept only as context (designer answer 5). */
export const MenuStatusCell = ({ row }: MenuStatusCellProps) => {
    if (row.context) {
        return null;
    }
    const tag = STATUS_TAGS[row.status];
    return <Tag variant={tag.variant} content={tag.text} />;
};
