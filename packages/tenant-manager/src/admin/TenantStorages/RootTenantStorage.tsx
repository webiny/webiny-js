import React, { useEffect } from "react";
import { useFeature } from "@webiny/app-admin";
import { useModel } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";
import { RootStorage } from "./RootStorage.js";

/**
 * Root's storage, read-only, in the Tenant Manager list's sidebar. Root always runs on the deploy's
 * default storage. Shown only in the Tenant model's list (the sidebar footer is every model's).
 */
export const RootTenantStorage = () => {
    const { model } = useModel();
    const { listPresenter } = useFeature(TenantStoragesFeature);
    const isTenantModel = model.modelId === TENANT_MODEL_ID;

    useEffect(() => {
        if (isTenantModel) {
            listPresenter.init();
        }
    }, [isTenantModel]);

    if (!isTenantModel) {
        return null;
    }
    return <RootStorage presenter={listPresenter} />;
};
