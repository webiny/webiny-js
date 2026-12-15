import React from "react";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { ReactComponent as LanguageIcon } from "@webiny/icons/language.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as DuplicateIcon } from "@webiny/icons/content_copy.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { Routes } from "~/admin/routes.js";
import { OptionalDisabledReason } from "~/admin/presentation/components/OptionalDisabledReason.js";
import { useRetryDuplicate } from "./useRetryDuplicate.js";
import { useDetachCopy } from "./useDetachCopy.js";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";
import type { MenuListRow } from "~/admin/presentation/MenuList/abstractions.js";

const CANNOT_OPEN_WHILE_DUPLICATING = "This menu opens once its duplication finishes.";

const REBUILD_STARTED = "Rebuild started.";

export interface MenuRowActionsProps {
    row: MenuListRow;
    presenter: MenuListPresenter.Interface;
}

/**
 * The row menu: Open, Menu settings, Language copies (originals), Rebuild,
 * Duplicate as new menu, Detach (copies), then Delete last. A stopped duplicate shows Retry
 * duplicate and Delete only. A disabled item explains why in a tooltip.
 */
export const MenuRowActions = ({ row, presenter }: MenuRowActionsProps) => {
    const { goToRoute } = useRouter();
    const toast = useToast();
    const retryDuplicate = useRetryDuplicate(presenter);
    const detachCopy = useDetachCopy(presenter);

    const rebuildRow = async () => {
        const { error } = await presenter.rebuild(row.id);
        if (error) {
            toast.showWarningToast({ title: error });
            return;
        }
        toast.showSuccessToast({ title: REBUILD_STARTED });
    };

    const deleteRow = () => {
        presenter.requestDelete(row.id, menu => {
            const deletedText = menu.text();
            toast.showSuccessToast({ title: deletedText });
        });
    };

    const trigger = (
        <IconButton
            icon={<MoreVerticalIcon />}
            variant={"ghost"}
            size={"sm"}
            aria-label={"Menu actions"}
        />
    );

    const remove = (
        <OptionalDisabledReason reason={row.deleteDisabledReason}>
            <DropdownMenu.Item
                icon={<DeleteIcon />}
                text={"Delete"}
                variant={"destructive"}
                disabled={!row.canDelete}
                onClick={deleteRow}
            />
        </OptionalDisabledReason>
    );

    if (row.stoppedDuplicate) {
        return (
            <DropdownMenu align={"end"} trigger={trigger}>
                <OptionalDisabledReason reason={row.retryDisabledReason}>
                    <DropdownMenu.Item
                        icon={<RefreshIcon />}
                        text={"Retry duplicate"}
                        disabled={!row.canRetryDuplicate}
                        onClick={() => void retryDuplicate(row.id)}
                    />
                </OptionalDisabledReason>
                <DropdownMenu.Separator />
                {remove}
            </DropdownMenu>
        );
    }

    const openReason = row.canOpen ? null : CANNOT_OPEN_WHILE_DUPLICATING;

    const open = (
        <OptionalDisabledReason reason={openReason}>
            <DropdownMenu.Item
                icon={<EditIcon />}
                text={"Open"}
                disabled={!row.canOpen}
                onClick={() => goToRoute(Routes.Editor, { menuId: row.id })}
            />
        </OptionalDisabledReason>
    );

    const settings = (
        <OptionalDisabledReason reason={row.duplicatingDisabledReason}>
            <DropdownMenu.Item
                icon={<SettingsIcon />}
                text={"Menu settings"}
                disabled={!!row.duplicatingDisabledReason}
                onClick={() => goToRoute(Routes.Editor, { menuId: row.id, drawer: "settings" })}
            />
        </OptionalDisabledReason>
    );

    const copies = (
        <OptionalDisabledReason reason={row.duplicatingDisabledReason}>
            <DropdownMenu.Item
                icon={<LanguageIcon />}
                text={"Language copies"}
                disabled={!!row.duplicatingDisabledReason}
                onClick={() => presenter.openLanguageCopies(row.id)}
            />
        </OptionalDisabledReason>
    );

    const rebuild = (
        <OptionalDisabledReason reason={row.rebuildDisabledReason}>
            <DropdownMenu.Item
                icon={<RefreshIcon />}
                text={"Rebuild"}
                disabled={!row.canRebuild}
                onClick={rebuildRow}
            />
        </OptionalDisabledReason>
    );

    const duplicate = (
        <OptionalDisabledReason reason={row.duplicateDisabledReason}>
            <DropdownMenu.Item
                icon={<DuplicateIcon />}
                text={"Duplicate as new menu"}
                disabled={!row.canDuplicate}
                onClick={() => presenter.openDuplicate(row.id)}
            />
        </OptionalDisabledReason>
    );

    const detach = (
        <OptionalDisabledReason reason={row.detachDisabledReason}>
            <DropdownMenu.Item
                icon={<DetachIcon />}
                text={"Detach"}
                disabled={!row.canDetach}
                onClick={() => detachCopy(row.id)}
            />
        </OptionalDisabledReason>
    );

    return (
        <DropdownMenu align={"end"} trigger={trigger}>
            {open}
            {settings}
            {row.isRoot ? copies : null}
            {rebuild}
            <DropdownMenu.Separator />
            {duplicate}
            {row.isRoot ? null : detach}
            <DropdownMenu.Separator />
            {remove}
        </DropdownMenu>
    );
};
