import React from "react";
import { RegisterFeature } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";
import { TenantStorageCell } from "./TenantStorageCell.js";
import { WithStorageChoice } from "./WithStorageChoice.js";

const { Browser } = ContentEntryListConfig;

/**
 * Root's Tenant Manager, when the deploy has more than one storage: the Storage column. Root's own
 * storage is in the sidebar's tenant menu (`ManageTenantsItem`). The Tenant form's Storage field is
 * a plain select the API adds to the Tenant model (which only root has).
 */
export const TenantStorages = () => {
    return (
        <>
            <RegisterFeature feature={TenantStoragesFeature} />
            <ContentEntryListConfig>
                <WithStorageChoice>
                    <Browser.Table.Column
                        name={"storage"}
                        header={"Storage"}
                        modelIds={[TENANT_MODEL_ID]}
                        cell={<TenantStorageCell />}
                        before={"tenant"}
                    />
                </WithStorageChoice>
            </ContentEntryListConfig>
        </>
    );
};
