import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { IconButton } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { ReactComponent as SettingsIcon } from "@webiny/icons/settings.svg";
import { Routes } from "~/admin/routes.js";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";
import { NewMenuButton } from "./NewMenuButton.js";

export interface HeaderActionsProps {
    presenter: MenuListPresenter.Interface;
    onNewMenu: () => void;
}

export const HeaderActions = createReactiveComponent(
    ({ presenter, onNewMenu }: HeaderActionsProps) => {
        const { goToRoute } = useRouter();
        return (
            <>
                {presenter.vm.permissions.canReadSettings ? (
                    <Tooltip
                        content={"Navigation settings"}
                        side={"bottom"}
                        trigger={
                            <IconButton
                                icon={<SettingsIcon />}
                                variant={"ghost"}
                                aria-label={"Navigation settings"}
                                onClick={() => goToRoute(Routes.Settings)}
                            />
                        }
                    />
                ) : null}
                <NewMenuButton presenter={presenter} onNewMenu={onNewMenu} />
            </>
        );
    }
);
