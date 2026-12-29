import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app-admin";
import { ChangeStorageDialog } from "./ChangeStorageDialog.js";
import { TenantMovesFeature } from "./feature.js";

/*
 * Keeps the moves' state up to date while the tenants list is open, and holds the dialog, which outlives
 * the menu that opens it.
 */
export const TenantMoves = () => {
    const { listPresenter, changePresenter } = useFeature(TenantMovesFeature);

    useEffect(() => {
        listPresenter.init();
        return () => {
            listPresenter.dispose();
            changePresenter.close();
        };
    }, [listPresenter, changePresenter]);

    return <ChangeStorageDialog presenter={changePresenter} />;
};
