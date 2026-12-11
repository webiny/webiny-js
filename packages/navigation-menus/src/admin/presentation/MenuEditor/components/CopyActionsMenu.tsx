import React from "react";
import { observer } from "mobx-react-lite";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";
import type { IMenuEditorPresenter } from "../abstractions.js";

const COPY_ACTIONS_LABEL = "Copy actions";

export interface CopyActionsMenuProps {
    presenter: IMenuEditorPresenter;
}

/**
 * A copy's toolbar ⋯ menu: Detach, disabled with the menu list's reason or while the copy has
 * unsaved changes (A63). An original has none.
 */
export const CopyActionsMenu = observer(({ presenter }: CopyActionsMenuProps) => {
    const { vm } = presenter;
    if (!vm.isCopy) {
        return null;
    }

    const trigger = (
        <IconButton
            icon={<MoreIcon />}
            variant={"ghost"}
            size={"sm"}
            aria-label={COPY_ACTIONS_LABEL}
        />
    );

    const detach = (
        <DropdownMenu.Item
            icon={<DetachIcon />}
            text={"Detach"}
            disabled={!vm.canDetach}
            onClick={() => presenter.openDetach()}
        />
    );

    return (
        <DropdownMenu align={"end"} trigger={trigger}>
            <OptionalDisabledReason reason={vm.detachDisabledReason}>
                {detach}
            </OptionalDisabledReason>
        </DropdownMenu>
    );
});
