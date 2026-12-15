import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";
import { SHARED_REASONS } from "~/admin/domain/sharedReasons.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

export interface NewMenuButtonProps {
    presenter: MenuListPresenter.Interface;
    onNewMenu: () => void;
}

/** "New menu" opens the dialog; disabled with the reason without `canCreate`. */
export const NewMenuButton = createReactiveComponent(
    ({ presenter, onNewMenu }: NewMenuButtonProps) => {
        const button = (
            <Button
                variant={"primary"}
                text={"New menu"}
                icon={<AddIcon />}
                disabled={!presenter.vm.permissions.canCreate}
                onClick={onNewMenu}
            />
        );
        if (presenter.vm.permissions.canCreate) {
            return button;
        }
        return (
            <DisabledWithReason reason={SHARED_REASONS.notAllowedToCreate}>
                {button}
            </DisabledWithReason>
        );
    }
);
