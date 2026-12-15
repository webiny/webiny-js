import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as DetachIcon } from "@webiny/icons/link_off.svg";
import { OptionalDisabledReason } from "~/admin/presentation/components/OptionalDisabledReason.js";
import { DetachCopyText } from "~/admin/presentation/Lifecycle/DetachCopyText.js";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";

export interface CopyLineActionsMenuProps {
    presenter: LanguageCopiesPresenter.Interface;
    line: CopyLineVm;
}

export const CopyLineActionsMenu = createReactiveComponent(
    ({ presenter, line }: CopyLineActionsMenuProps) => {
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
                        const text = DetachCopyText.of(title, languageLabel);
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
    }
);
