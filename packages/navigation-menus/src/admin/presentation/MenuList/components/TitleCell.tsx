import React from "react";
import { Text } from "@webiny/admin-ui";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";

const MUTED = "text-neutral-strong";

export interface TitleCellProps {
    row: MenuListRow;
}

export const TitleCell = ({ row }: TitleCellProps) => {
    const title = row.isRoot ? <strong>{row.title}</strong> : row.title;
    return <Text className={row.context ? MUTED : undefined}>{title}</Text>;
};
