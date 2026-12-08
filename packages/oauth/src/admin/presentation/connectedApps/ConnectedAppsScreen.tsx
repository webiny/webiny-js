import React, { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Heading } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ConnectionList } from "~/admin/presentation/connections/ConnectionList.js";
import { ConnectionEndpoints } from "./ConnectionEndpoints.js";
import { ConnectedAppsPresenterFeature } from "./feature.js";

/**
 * The signed-in user's Connected apps: the apps they allowed to act for them, in which tenants, with
 * a button to revoke each one, and the addresses apps connect to.
 */
export const ConnectedAppsScreen = createReactiveComponent(function ConnectedAppsScreen() {
    const { presenter } = useFeature(ConnectedAppsPresenterFeature);

    useEffect(() => {
        presenter.init();
    }, []);

    return (
        <div className={"flex flex-col gap-lg p-lg max-w-[900px]"}>
            <div className={"flex flex-col gap-sm"}>
                <Heading level={4}>Connected apps</Heading>
                <Text as={"div"} className={"text-neutral-strong"}>
                    {
                        "Apps you allowed to act for you. Each one can do everything you can do in its tenants until it's revoked or its connection ends."
                    }
                </Text>
            </div>
            <ConnectionEndpoints presenter={presenter} />
            <ConnectionList presenter={presenter} />
        </div>
    );
});
