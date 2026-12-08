import React, { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Heading } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ConnectionList } from "~/admin/presentation/connections/ConnectionList.js";
import { TenantConnectionsPresenterFeature } from "./feature.js";

/** Every user's connections covering this tenant, for whoever manages them here. */
export const TenantConnectionsScreen = createReactiveComponent(function TenantConnectionsScreen() {
    const { presenter } = useFeature(TenantConnectionsPresenterFeature);

    useEffect(() => {
        presenter.init();
    }, []);

    return (
        <div className={"flex flex-col gap-lg p-lg max-w-[900px]"}>
            <div className={"flex flex-col gap-sm"}>
                <Heading level={4}>Connected apps in this tenant</Heading>
                <Text as={"div"} className={"text-neutral-strong"}>
                    {
                        "Apps users allowed to act for them here. Revoking one takes only this tenant off it: it keeps working in the user's other tenants."
                    }
                </Text>
            </div>
            <ConnectionList presenter={presenter} />
        </div>
    );
});
