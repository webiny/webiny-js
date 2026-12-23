import React from "react";
import { useFeature } from "@webiny/app";
import { AdminConfig } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { WcpEnvironmentNoticePresenterFeature } from "@webiny/app-admin";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as ConstructionIcon } from "@webiny/icons/construction.svg";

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
                element={
                    <Menu.Item
                        text={
                            <Tooltip
                                side={"right"}
                                content={notice.description}
                                trigger={<span>{notice.label}</span>}
                            />
                        }
                        icon={
                            <Menu.Item.Icon element={<ConstructionIcon />} label={notice.label} />
                        }
                    />
                }
            />
        </AdminConfig>
    );
});
