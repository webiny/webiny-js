import React, { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { Text } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms";
import type { TenantEntry } from "~/admin/types.js";
import { TenantStoragesFeature } from "./feature.js";

const { useTableRow, isFolderRow } = ContentEntryListConfig.Browser.Table.Column;

const StorageLabel = observer(({ tenant }: { tenant: TenantEntry }) => {
    const { listPresenter } = useFeature(TenantStoragesFeature);

    useEffect(() => {
        listPresenter.init();
    }, []);

    const label = listPresenter.labelFor(tenant.entryId, tenant.values.extensions?.storage);
    return <Text as={"div"}>{label || "-"}</Text>;
});

/** The storage a tenant runs on, from its core record (before install, the one it will go on). */
export const TenantStorageCell = () => {
    const { row } = useTableRow<TenantEntry>();

    if (isFolderRow(row)) {
        return <>{"-"}</>;
    }

    return <StorageLabel tenant={row.data} />;
};
