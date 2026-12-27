import React, { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useFeature } from "@webiny/app-admin";
import { useModel } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";

interface WithStorageChoiceProps {
    children: React.ReactNode;
}

/** In the tenants list, renders its children when the deploy has more than one storage. */
export const WithStorageChoice = createReactiveComponent(({ children }: WithStorageChoiceProps) => {
    const { model } = useModel();
    const { listPresenter } = useFeature(TenantStoragesFeature);
    const isTenantList = model.modelId === TENANT_MODEL_ID;

    useEffect(() => {
        if (isTenantList) {
            listPresenter.init();
        }
    }, [isTenantList]);

    if (!isTenantList || !listPresenter.vm.hasStorageChoice) {
        return null;
    }
    return <>{children}</>;
});
