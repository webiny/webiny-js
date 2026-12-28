import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { ReactComponent as StorageIcon } from "@webiny/icons/storage.svg";
import type { TenantEntry } from "~/admin/types.js";
import { StorageCopiesFeature } from "./feature.js";

const { Browser } = ContentEntryListConfig;
const { useTableRow } = Browser.Table.Column;

export const ChangeStorageAction = createReactiveComponent(function ChangeStorageAction() {
    const { row } = useTableRow<TenantEntry>();
    const { listPresenter, changePresenter } = useFeature(StorageCopiesFeature);

    if (!listPresenter.canBeMoved(row.data)) {
        return null;
    }

    return (
        <Browser.Entry.Action.OptionsMenuItem
            icon={<StorageIcon />}
            label={"Change storage"}
            onAction={() => changePresenter.open(row.data)}
            disabled={listPresenter.isBeingCopied(row.data)}
            data-testid={"tenant-manager.change-storage"}
        />
    );
});
