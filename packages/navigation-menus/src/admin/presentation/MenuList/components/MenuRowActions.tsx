import React from "react";
import { DropdownMenu, IconButton } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { Routes } from "~/admin/routes.js";
import { DisabledWithReason } from "./DisabledWithReason.js";
import type { IMenuListPresenter, MenuListRow } from "../abstractions.js";

/** Placeholder until the designer gives the wording (design-ask). */
const CANNOT_OPEN_WHILE_DUPLICATING = "This menu opens once its duplication finishes.";

export interface MenuRowActionsProps {
    row: MenuListRow;
    presenter: IMenuListPresenter;
}

/**
 * The row menu (designer answer 1): Open, then Delete last. The later items arrive with their
 * features (7b, 7d, 7e). On an original with copies Delete stays enabled and opens the blocked
 * dialog. A disabled item explains why in a tooltip.
 */
export const MenuRowActions = ({ row, presenter }: MenuRowActionsProps) => {
    const { goToRoute } = useRouter();

    const open = (
        <DropdownMenu.Item
            icon={<EditIcon />}
            text={"Open"}
            disabled={!row.canOpen}
            onClick={() => goToRoute(Routes.Editor, { menuId: row.id })}
        />
    );

    const remove = (
        <DropdownMenu.Item
            icon={<DeleteIcon />}
            text={"Delete"}
            variant={"destructive"}
            disabled={!row.canDelete}
            onClick={() => presenter.requestDelete(row.id)}
        />
    );

    return (
        <DropdownMenu
            align={"end"}
            trigger={
                <IconButton
                    icon={<MoreVerticalIcon />}
                    variant={"ghost"}
                    size={"sm"}
                    aria-label={"Menu actions"}
                />
            }
        >
            {row.canOpen ? (
                open
            ) : (
                <DisabledWithReason reason={CANNOT_OPEN_WHILE_DUPLICATING}>
                    {open}
                </DisabledWithReason>
            )}
            <DropdownMenu.Separator />
            {row.deleteDisabledReason ? (
                <DisabledWithReason reason={row.deleteDisabledReason}>{remove}</DisabledWithReason>
            ) : (
                remove
            )}
        </DropdownMenu>
    );
};
