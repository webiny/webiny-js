import React from "react";
import { Button, Tag } from "@webiny/admin-ui";
import type { IMenuListPresenter, MenuListRow } from "../abstractions.js";
import { STATUS_TAGS } from "../../statusTag.js";
import { useRetryDuplicate } from "./useRetryDuplicate.js";

export interface MenuStatusCellProps {
    row: MenuListRow;
    presenter: IMenuListPresenter;
}

/**
 * The status as a word; none on a root kept only as context (designer answer 5). A stopped
 * duplicate adds a "Retry" button for those who may create menus.
 */
export const MenuStatusCell = ({ row, presenter }: MenuStatusCellProps) => {
    const retryDuplicate = useRetryDuplicate(presenter);

    if (row.context) {
        return null;
    }
    const tag = STATUS_TAGS[row.status];
    const status = <Tag variant={tag.variant} content={tag.text} />;
    if (!row.canRetryDuplicate) {
        return status;
    }
    return (
        <div className={"flex items-center gap-sm"}>
            {status}
            <Button
                variant={"ghost"}
                size={"sm"}
                text={"Retry"}
                onClick={() => void retryDuplicate(row.id)}
            />
        </div>
    );
};
