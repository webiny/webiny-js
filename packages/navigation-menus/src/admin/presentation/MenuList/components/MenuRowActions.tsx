import React from "react";
import { DropdownMenu, IconButton, useToast } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { ReactComponent as LanguageIcon } from "@webiny/icons/language.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { Routes } from "~/admin/routes.js";
import { DisabledWithReason } from "./DisabledWithReason.js";
import type { IMenuListPresenter, MenuListRow } from "../abstractions.js";

/** Placeholder until the designer gives the wording (design-ask). */
const CANNOT_OPEN_WHILE_DUPLICATING = "This menu opens once its duplication finishes.";

/** Placeholder until the designer gives the wording (design-ask). */
const REBUILD_STARTED = "Rebuild started.";

export interface MenuRowActionsProps {
    row: MenuListRow;
    presenter: IMenuListPresenter;
}

/**
 * The row menu (designer answer 1): Open, Menu settings, Language copies (originals), Rebuild, then Delete last. "Menu settings" opens the editor with its settings drawer. On an original with copies Delete stays enabled and opens the blocked
 * dialog. A disabled item explains why in a tooltip.
 */
export const MenuRowActions = ({ row, presenter }: MenuRowActionsProps) => {
    const { goToRoute } = useRouter();
    const toast = useToast();

    const rebuildRow = async () => {
        const { error } = await presenter.rebuild(row.id);
        if (error) {
            toast.showWarningToast({ title: error });
            return;
        }
        toast.showSuccessToast({ title: REBUILD_STARTED });
    };

    const open = (
        <DropdownMenu.Item
            icon={<EditIcon />}
            text={"Open"}
            disabled={!row.canOpen}
            onClick={() => goToRoute(Routes.Editor, { menuId: row.id })}
        />
    );

    const settings = (
        <DropdownMenu.Item
            icon={<SettingsIcon />}
            text={"Menu settings"}
            disabled={!row.canOpen}
            onClick={() => goToRoute(Routes.Editor, { menuId: row.id, drawer: "settings" })}
        />
    );

    const copies = (
        <DropdownMenu.Item
            icon={<LanguageIcon />}
            text={"Language copies"}
            disabled={!row.canOpen}
            onClick={() => presenter.openLanguageCopies(row.id)}
        />
    );

    const rebuild = (
        <DropdownMenu.Item
            icon={<RefreshIcon />}
            text={"Rebuild"}
            disabled={!row.canRebuild}
            onClick={rebuildRow}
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
            {row.canOpen ? (
                settings
            ) : (
                <DisabledWithReason reason={CANNOT_OPEN_WHILE_DUPLICATING}>
                    {settings}
                </DisabledWithReason>
            )}
            {row.summary.isRoot ? (
                row.canOpen ? (
                    copies
                ) : (
                    <DisabledWithReason reason={CANNOT_OPEN_WHILE_DUPLICATING}>
                        {copies}
                    </DisabledWithReason>
                )
            ) : null}
            {row.rebuildDisabledReason ? (
                <DisabledWithReason reason={row.rebuildDisabledReason}>
                    {rebuild}
                </DisabledWithReason>
            ) : (
                rebuild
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
