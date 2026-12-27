import React from "react";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { TenantEntry } from "~/admin/types.js";
import type { TenantStorageListPresenter } from "./abstractions.js";

interface StorageLabelProps {
    presenter: TenantStorageListPresenter.Interface;
    tenant: TenantEntry;
}

/** The name of the storage a tenant runs on (before install, the one it will go on). */
export const StorageLabel = createReactiveComponent(({ presenter, tenant }: StorageLabelProps) => {
    const { extensions, isInstalled } = tenant.values;
    const label = presenter.labelFor({
        id: tenant.entryId,
        isInstalled,
        storage: extensions?.storage
    });
    return <Text as={"div"}>{label || "-"}</Text>;
});
