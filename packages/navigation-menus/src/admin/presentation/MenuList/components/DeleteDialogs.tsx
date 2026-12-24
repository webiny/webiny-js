import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import type { MenuListPresenter } from "~/admin/presentation/MenuList/abstractions.js";
import { DeleteMenuDialogs } from "~/admin/presentation/Lifecycle/components/DeleteMenuDialogs.js";
import { useDetachCopy } from "./useDetachCopy.js";

export interface DeleteDialogsProps {
    presenter: MenuListPresenter.Interface;
}

export const DeleteDialogs = createReactiveComponent(({ presenter }: DeleteDialogsProps) => {
    const detachCopy = useDetachCopy(presenter);
    // The blocked dialog steps aside while Detach is open, and comes back when it closes.
    if (presenter.detach.vm.open) {
        return null;
    }
    return <DeleteMenuDialogs presenter={presenter.delete} onDetach={detachCopy} />;
});
