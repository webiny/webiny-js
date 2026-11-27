import React, { useEffect } from "react";
import { useFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms";
import type { TenantEntry } from "~/admin/types.js";
import { TenantStoragesFeature } from "./feature.js";
import { StorageLabel } from "./StorageLabel.js";

const { useTableRow, isFolderRow } = ContentEntryListConfig.Browser.Table.Column;

/** The storage a tenant runs on, from its entry (before install, the one it will go on). */
export const TenantStorageCell = () => {
    const { row } = useTableRow<TenantEntry>();
    const { listPresenter } = useFeature(TenantStoragesFeature);

    useEffect(() => {
        listPresenter.init();
    }, []);

    if (isFolderRow(row)) {
        return <>{"-"}</>;
    }

    return <StorageLabel presenter={listPresenter} tenant={row.data} />;
};
