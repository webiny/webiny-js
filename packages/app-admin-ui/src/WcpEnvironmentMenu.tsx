import React from "react";
import { useFeature } from "@webiny/app";
import { AdminConfig } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { WcpEnvironmentNoticePresenterFeature } from "@webiny/app-admin";
import { NonProductionIndicator } from "./NonProductionIndicator.js";

const { Menu } = AdminConfig;

export const WcpEnvironmentMenu = createReactiveComponent(() => {
    const { presenter } = useFeature(WcpEnvironmentNoticePresenterFeature);
    const { notice } = presenter.vm;

    if (!notice) {
        return null;
    }

    return (
        <AdminConfig>
            <Menu.Footer
                name={"wcpEnvironment"}
                pin={"end"}
                element={<NonProductionIndicator notice={notice} />}
            />
        </AdminConfig>
    );
});
