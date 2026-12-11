import React from "react";
import { observer } from "mobx-react-lite";
import { DropdownMenu, IconButton, useToast } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import { detachCopyText } from "../../Lifecycle/detachCopyText.js";
import type { CopyLineVm, ILanguageCopiesPresenter } from "../abstractions.js";

export interface CopyLineActionsMenuProps {
    presenter: ILanguageCopiesPresenter;
    line: CopyLineVm;
}

/** A copy block's ⋯ menu: Detach, with the menu list's rules (A63); a detach shows a toast. */
export const CopyLineActionsMenu = observer(({ presenter, line }: CopyLineActionsMenuProps) => {
    const toast = useToast();

    const trigger = (
        <IconButton
            icon={<MoreIcon />}
            variant={"ghost"}
            size={"sm"}
            aria-label={`${line.languageLabel} copy actions`}
        />
    );

    const detach = (
        <DropdownMenu.Item
            icon={<DetachIcon />}
            text={"Detach"}
            disabled={!line.canDetach}
            onClick={() =>
                presenter.openDetach(line.menuId, (title, languageLabel) => {
                    const text = detachCopyText(title, languageLabel);
                    toast.showSuccessToast({ title: text });
                })
            }
        />
    );

    return (
        <DropdownMenu align={"end"} trigger={trigger}>
            {line.detachDisabledReason ? (
                <DisabledWithReason reason={line.detachDisabledReason}>{detach}</DisabledWithReason>
            ) : (
                detach
            )}
        </DropdownMenu>
    );
});
