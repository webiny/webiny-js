import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";
import { TenantStorageCell } from "./TenantStorageCell.js";
import { WithPerTenantStorage } from "./WithPerTenantStorage.js";

const { Browser } = ContentEntryListConfig;

/**
 * Root's Tenant Manager, with `perTenantStorage` on: the Storage column. Root's own storage is in the
 * sidebar's tenant menu (`ManageTenantsItem`). With the flag off, neither. The Tenant form's Storage
 * field is a plain select the API adds to the Tenant model (which only root has) with the flag on;
 * tenants keep running on their storage either way.
 */
export const TenantStorages = () => {
    return (
        <>
            <RegisterFeature feature={TenantStoragesFeature} />
            <ContentEntryListConfig>
                <WithPerTenantStorage>
                    <Browser.Table.Column
                        name={"storage"}
                        header={"Storage"}
                        modelIds={[TENANT_MODEL_ID]}
                        cell={<TenantStorageCell />}
                        before={"tenant"}
                    />
                </WithPerTenantStorage>
            </ContentEntryListConfig>
        </>
    );
};
