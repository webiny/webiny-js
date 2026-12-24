import React from "react";
import { useFeature } from "@webiny/app";
import { AdminConfig } from "@webiny/app-admin";
import { createReactiveComponent } from "@webiny/app-admin";
import { WcpEnvironmentNoticePresenterFeature } from "@webiny/app-admin";
import { Icon } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Tooltip } from "@webiny/admin-ui";
import { ReactComponent as ConstructionIcon } from "@webiny/icons/construction.svg";
import { ReactComponent as InfoIcon } from "@webiny/icons/info.svg";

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
                        readOnly={true}
                        text={
                            <Tooltip
                                side={"right"}
                                content={
                                    <>
                                        {notice.description}{" "}
                                        <Link
                                            to={notice.learnMoreUrl}
                                            target={"_blank"}
                                            rel={"noopener noreferrer"}
                                            variant={"secondary-negative"}
                                            underline={true}
                                        >
                                            Learn more
                                        </Link>
                                    </>
                                }
                                trigger={
                                    <span className={"flex items-center gap-xs cursor-help"}>
                                        {notice.label}
                                        <Icon
                                            label={"More information"}
                                            icon={<InfoIcon />}
                                            size={"sm"}
                                            color={"neutral-light"}
                                        />
                                    </span>
                                }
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
