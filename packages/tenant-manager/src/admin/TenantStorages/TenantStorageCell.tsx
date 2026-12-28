import React from "react";
import { useFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms";
import { StorageCopyState } from "~/admin/StorageCopies/StorageCopyState.js";
import type { TenantEntry } from "~/admin/types.js";
import { TenantStoragesFeature } from "./feature.js";
import { StorageLabel } from "./StorageLabel.js";

const { useTableRow, isFolderRow } = ContentEntryListConfig.Browser.Table.Column;

/*
 * The storage a tenant runs on, from its entry (before install, the one it will go on), and the state of
 * its copy to another one.
 */
export const TenantStorageCell = () => {
    const { row } = useTableRow<TenantEntry>();
    const { listPresenter } = useFeature(TenantStoragesFeature);

    if (isFolderRow(row)) {
        return <>{"-"}</>;
    }

    return (
        <div>
            <StorageLabel presenter={listPresenter} tenant={row.data} />
            <StorageCopyState entry={row.data} />
        </div>
    );
};
