import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app-admin";
import { ChangeStorageDialog } from "./ChangeStorageDialog.js";
import { StorageCopiesFeature } from "./feature.js";
import { SwitchStorageDialog } from "./SwitchStorageDialog.js";

/*
 * Keeps the copies' state up to date while the tenants list is open, and holds the dialogs, which outlive
 * the menu and the row that open them.
 */
export const StorageCopies = () => {
    const { listPresenter, changePresenter, switchPresenter } = useFeature(StorageCopiesFeature);

    useEffect(() => {
        listPresenter.init();
        return () => {
            listPresenter.dispose();
            changePresenter.close();
            switchPresenter.close();
        };
    }, [listPresenter, changePresenter, switchPresenter]);

    return (
        <>
            <ChangeStorageDialog presenter={changePresenter} />
            <SwitchStorageDialog presenter={switchPresenter} />
        </>
    );
};
