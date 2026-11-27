import React from "react";
import { AdminConfig, RegisterFeature, useFeatureFlags } from "@webiny/app-admin";
import { ContentEntryListConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/list.js";
import { PER_TENANT_STORAGE_FLAG, TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";
import { TenantStoragePickerRenderer } from "./TenantStoragePickerRenderer.js";
import { TENANT_STORAGE_FORM_RENDERER } from "./TenantStorageCmsRenderer.js";
import { TenantStorageCell } from "./TenantStorageCell.js";
import { RootTenantStorage } from "./RootTenantStorage.js";

const { Browser } = ContentEntryListConfig;

/** Renders its children only with `perTenantStorage` on. */
const WithPerTenantStorage = ({ children }: { children: React.ReactNode }) => {
    const featureFlags = useFeatureFlags();
    if (!featureFlags.isEnabled(PER_TENANT_STORAGE_FLAG)) {
        return null;
    }
    return <>{children}</>;
};

/**
 * Root's Tenant Manager, with `perTenantStorage` on: the storage picker on the Tenant form, the
 * Storage column and root's storage. With it off, none of them: the API leaves the field out of the
 * Tenant model (which only root has), and tenants keep running on their storage.
 */
export const TenantStorages = () => {
    return (
        <>
            {/* The picker's renderer and read-only rule act only on the field, which the flag adds. */}
            <RegisterFeature feature={TenantStoragesFeature} />
            <AdminConfig>
                <WithPerTenantStorage>
                    <AdminConfig.Form.FieldRenderer
                        name={TENANT_STORAGE_FORM_RENDERER}
                        component={TenantStoragePickerRenderer}
                    />
                </WithPerTenantStorage>
            </AdminConfig>
            <ContentEntryListConfig>
                <WithPerTenantStorage>
                    <Browser.Table.Column
                        name={"storage"}
                        header={"Storage"}
                        modelIds={[TENANT_MODEL_ID]}
                        cell={<TenantStorageCell />}
                        before={"tenant"}
                    />
                    <Browser.Sidebar.Footer
                        name={"tenantStorage"}
                        element={<RootTenantStorage />}
                    />
                </WithPerTenantStorage>
            </ContentEntryListConfig>
        </>
    );
};
