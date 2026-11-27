import React, { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { Text } from "@webiny/admin-ui";
import { useFeature } from "@webiny/app-admin";
import { useModel } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantStoragesFeature } from "./feature.js";

const RootStorage = observer(() => {
    const { listPresenter } = useFeature(TenantStoragesFeature);

    useEffect(() => {
        listPresenter.init();
    }, []);

    const label = listPresenter.vm.rootStorageLabel;
    if (!label) {
        return null;
    }

    return (
        <div className={"wby-px-md wby-py-sm"} data-testid={"tenant-manager.root-storage"}>
            <Text size={"sm"} className={"wby-text-neutral-strong"}>
                {"Root tenant storage: "}
                {label}
            </Text>
        </div>
    );
});

/**
 * Root's storage, read-only, in the Tenant Manager list's sidebar. Root always runs on the deploy's
 * default storage. Shown only in the Tenant model's list (the sidebar footer is every model's).
 */
export const RootTenantStorage = () => {
    const { model } = useModel();
    if (model.modelId !== TENANT_MODEL_ID) {
        return null;
    }
    return <RootStorage />;
};
