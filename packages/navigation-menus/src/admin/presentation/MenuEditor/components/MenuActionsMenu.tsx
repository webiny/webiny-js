import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { ReactComponent as DuplicateIcon } from "@webiny/icons/content_copy.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { Routes } from "~/admin/routes.js";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";
import type { IMenuEditorPresenter } from "../abstractions.js";

const COPY_ACTIONS_LABEL = "Copy actions";
const MENU_ACTIONS_LABEL = "Menu actions";

export interface MenuActionsMenuProps {
    presenter: IMenuEditorPresenter;
}

/**
 * The toolbar ⋯ menu (Decision 1): Detach (copies only), Duplicate as new menu, then Delete menu;
 * each disabled with the menu list's reason or while the menu has unsaved changes. A revision
 * view has none. A deleted menu leaves the editor for the menu list.
 */
export const MenuActionsMenu = createReactiveComponent(function MenuActionsMenu({
    presenter
}: MenuActionsMenuProps) {
    const { goToRoute } = useRouter();
    const { vm } = presenter;
    if (vm.viewingRevision) {
        return null;
    }

    const label = vm.isCopy ? COPY_ACTIONS_LABEL : MENU_ACTIONS_LABEL;
    const trigger = (
        <IconButton icon={<MoreIcon />} variant={"ghost"} size={"sm"} aria-label={label} />
    );

    const detach = (
        <OptionalDisabledReason reason={vm.detachDisabledReason}>
            <DropdownMenu.Item
                icon={<DetachIcon />}
                text={"Detach"}
                disabled={!vm.canDetach}
                onClick={() => presenter.openDetach()}
            />
        </OptionalDisabledReason>
    );

    return (
        <DropdownMenu align={"end"} trigger={trigger}>
            {vm.isCopy ? detach : null}
            <OptionalDisabledReason reason={vm.duplicateDisabledReason}>
                <DropdownMenu.Item
                    icon={<DuplicateIcon />}
                    text={"Duplicate as new menu"}
                    disabled={!vm.canDuplicate}
                    onClick={() => presenter.openDuplicate()}
                />
            </OptionalDisabledReason>
            <OptionalDisabledReason reason={vm.deleteMenuDisabledReason}>
                <DropdownMenu.Item
                    icon={<DeleteIcon />}
                    text={"Delete menu"}
                    variant={"destructive"}
                    disabled={!vm.canDeleteMenu}
                    onClick={() => presenter.openDelete(() => goToRoute(Routes.List))}
                />
            </OptionalDisabledReason>
        </DropdownMenu>
    );
});
