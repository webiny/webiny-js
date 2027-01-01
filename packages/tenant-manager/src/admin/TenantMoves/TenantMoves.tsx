import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app-admin";
import { ChangeStorageDialog } from "./ChangeStorageDialog.js";
import { TenantMovesFeature } from "./feature.js";
import { TenantMovePanel } from "./TenantMovePanel/TenantMovePanel.js";

/*
 * Keeps the moves' state up to date while the tenants list is open, and holds the dialog and the panel,
 * which outlive the menu that opens them.
 */
export const TenantMoves = () => {
    const { listPresenter, panelPresenter, changePresenter } = useFeature(TenantMovesFeature);

    useEffect(() => {
        listPresenter.init();
        return () => {
            listPresenter.dispose();
            changePresenter.close();
            panelPresenter.close();
        };
    }, [listPresenter, panelPresenter, changePresenter]);

    return (
        <>
            <ChangeStorageDialog presenter={changePresenter} />
            <TenantMovePanel presenter={panelPresenter} />
        </>
    );
};
