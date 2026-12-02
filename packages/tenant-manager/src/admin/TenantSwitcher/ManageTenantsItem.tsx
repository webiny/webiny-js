import React, { useEffect } from "react";
import { DropdownMenu } from "@webiny/admin-ui";
import { ROOT_TENANT_ID } from "@webiny/app-admin";
import { TenantSwitcherManageItem } from "@webiny/app-admin";
import { useAuthentication } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import { useFeatureFlags } from "@webiny/app-admin";
import { useRouter } from "@webiny/app-admin";
import { useTenantContext } from "@webiny/app-admin";
import { Routes } from "@webiny/app-headless-cms";
import { ReactComponent as TenantIcon } from "@webiny/icons/business.svg";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "../TenantStorages/feature.js";
import { RootStorage } from "../TenantStorages/RootStorage.js";
import { isRootAdmin } from "./isRootAdmin.js";

export const ManageTenantsItem = TenantSwitcherManageItem.createDecorator(() => {
    return function ManageTenantsItem() {
        const { identity } = useAuthentication();
        const featureFlags = useFeatureFlags();
        const tenancy = useTenantContext();
        const { getLink } = useRouter();
        const { listPresenter } = useFeature(TenantStoragesFeature);
        const currentTenantId = identity.currentTenant.id;

        // This item mounts when the menu opens. Root's storage line shows once the storages load.
        useEffect(() => {
            listPresenter.initRootStorage(currentTenantId);
        }, [currentTenantId]);

        const canUseMultiTenancy = featureFlags.isEnabled("multiTenancy");
        if (!isRootAdmin(identity, canUseMultiTenancy)) {
            return null;
        }

        const link = getLink(Routes.ContentEntries.List, { modelId: TENANT_MODEL_ID });

        // Tenant Manager lives in the root tenant: from any other tenant, switch to root first.
        const openTenantManager = () => {
            if (identity.currentTenant.id !== ROOT_TENANT_ID) {
                // Stores root in local storage, so the next page load opens in root. It also makes
                // `TenancyProvider` reload the page at the origin, which would land on the dashboard.
                tenancy.setTenant(ROOT_TENANT_ID);
            }
            // A new navigation cancels the one still in progress, so this one wins over the reload
            // above and the user lands on Tenant Manager, not the dashboard.
            window.location.assign(link);
        };

        return (
            <>
                <DropdownMenu.Separator />
                <DropdownMenu.Item
                    icon={<DropdownMenu.Item.Icon element={<TenantIcon />} label={"Tenants"} />}
                    text={"Manage tenants"}
                    onClick={openTenantManager}
                />
                <RootStorage presenter={listPresenter} />
            </>
        );
    };
});
