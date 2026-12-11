import React from "react";
import { observer } from "mobx-react-lite";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { OptionalDisabledReason } from "../../components/OptionalDisabledReason.js";
import { detachCopyText } from "../../Lifecycle/detachCopyText.js";
import type { CopyLineVm } from "../abstractions.js";
import type { ILanguageCopiesPresenter } from "../abstractions.js";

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
            <OptionalDisabledReason reason={line.detachDisabledReason}>
                {detach}
            </OptionalDisabledReason>
        </DropdownMenu>
    );
});
